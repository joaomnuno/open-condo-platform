const get = require('lodash/get')

const conf = require('@open-condo/config')
const { fetch } = require('@open-condo/keystone/fetch')

const {
    HEURISTIC_TYPE_COORDINATES,
    HEURISTIC_TYPE_FALLBACK,
} = require('@address-service/domains/common/constants/heuristicTypes')
const { NOMINATIM_PROVIDER } = require('@address-service/domains/common/constants/providers')

const { AbstractSearchProvider } = require('./AbstractSearchProvider')

const DEFAULT_NOMINATIM_URL = 'https://nominatim.openstreetmap.org'
const DEFAULT_USER_AGENT = 'condo-address-service'

/**
 * Extract a house number from a free-text address query (see the suggest provider).
 * @param {string} query
 * @returns {string|null}
 */
function parseHouseNumber (query) {
    if (!query) return null
    const withoutPostal = String(query).replace(/\b\d{4}-\d{3}\b/g, ' ')
    const m = withoutPostal.match(/(?:^|[\s,])(\d{1,4}[a-zA-Z]?)(?=$|[\s,])/)
    return m ? m[1] : null
}

/**
 * Free, key-less geocoding via OpenStreetMap Nominatim (search side: resolves a
 * query to a full structured address used to build the address key).
 * @see https://nominatim.org/release-docs/develop/api/Search/
 */
class NominatimSearchProvider extends AbstractSearchProvider {

    constructor (args) {
        super(args)
        this.url = get(conf, 'NOMINATIM_URL', DEFAULT_NOMINATIM_URL).replace(/\/$/, '')
        this.userAgent = get(conf, 'NOMINATIM_USER_AGENT', DEFAULT_USER_AGENT)
        this.email = get(conf, 'NOMINATIM_EMAIL')
        this.countryCodes = get(conf, 'NOMINATIM_COUNTRYCODES')
    }

    getProviderName () {
        return NOMINATIM_PROVIDER
    }

    /**
     * @returns {Promise<Object[]>}
     */
    async get ({ query, context = null, helpers = {} }) {
        const params = new URLSearchParams({
            q: query,
            format: 'jsonv2',
            addressdetails: '1',
            limit: '5',
        })
        if (this.countryCodes) params.set('countrycodes', this.countryCodes)
        if (this.email) params.set('email', this.email)

        const url = `${this.url}/search?${params.toString()}`
        this.logger.info({ msg: 'request search nominatim', url })

        try {
            const response = await fetch(url, { headers: { 'User-Agent': this.userAgent } })
            if (response.status === 200) {
                const result = await response.json()
                this.logger.info({ msg: 'response search nominatim', url, status: response.status, count: Array.isArray(result) ? result.length : 0 })
                const items = Array.isArray(result) ? result : []
                // Attach the typed house number to street-level results (OSM often
                // lacks the house node), so the saved address has a building number.
                const houseNumber = parseHouseNumber(query)
                if (houseNumber) {
                    for (const item of items) {
                        const addr = item.address || (item.address = {})
                        if (get(item, 'addresstype') === 'road' && !addr.house_number) {
                            addr.house_number = houseNumber
                            item.display_name = `${houseNumber}, ${item.display_name}`
                        }
                    }
                }
                return items
            }
            const text = await response.text()
            this.logger.info({ msg: 'response search nominatim', url, status: response.status, data: text })
        } catch (err) {
            this.logger.error({ msg: 'nominatim search error', url, err })
            throw err
        }

        return []
    }

    /**
     * @param {Object[]} data
     * @returns {NormalizedBuilding[]}
     */
    normalize (data) {
        return data.map((item) => {
            const a = get(item, 'address', {})
            const countryCode = get(a, 'country_code')
            return {
                value: item.display_name,
                unrestricted_value: item.display_name,
                rawValue: item.display_name,
                data: {
                    postal_code: get(a, 'postcode'),
                    country: get(a, 'country'),
                    country_iso_code: countryCode ? String(countryCode).toUpperCase() : undefined,
                    region_with_type: get(a, 'state'),
                    region: get(a, 'state'),
                    area_with_type: get(a, 'county'),
                    area: get(a, 'county'),
                    city_with_type: get(a, 'city') || get(a, 'town') || get(a, 'municipality'),
                    city: get(a, 'city') || get(a, 'town') || get(a, 'municipality'),
                    city_district_with_type: get(a, 'city_district') || get(a, 'suburb') || get(a, 'district'),
                    city_district: get(a, 'city_district') || get(a, 'suburb') || get(a, 'district'),
                    settlement_with_type: get(a, 'village') || get(a, 'hamlet'),
                    settlement: get(a, 'village') || get(a, 'hamlet'),
                    street_with_type: get(a, 'road') || get(a, 'pedestrian') || get(a, 'footway'),
                    street: get(a, 'road') || get(a, 'pedestrian') || get(a, 'footway'),
                    house: get(a, 'house_number'),
                    geo_lat: item.lat ? Number(item.lat) : undefined,
                    geo_lon: item.lon ? Number(item.lon) : undefined,
                },
                provider: {
                    name: NOMINATIM_PROVIDER,
                    rawData: item,
                },
            }
        })
    }

    /**
     * OSM doesn't expose a FIAS-style id, so we key on coordinates (stable per
     * building) with the address-parts fallback as a backstop.
     * @param {import('@address-service/domains/common/utils/services/index.js').NormalizedBuilding} normalizedBuilding
     * @returns {Array<{type: string, value: string, reliability: number, meta?: object}>}
     */
    extractHeuristics (normalizedBuilding) {
        const heuristics = []

        const geoLat = get(normalizedBuilding, ['data', 'geo_lat'])
        const geoLon = get(normalizedBuilding, ['data', 'geo_lon'])
        if (geoLat != null && geoLon != null) {
            heuristics.push({
                type: HEURISTIC_TYPE_COORDINATES,
                value: `${geoLat},${geoLon}`,
                reliability: 80,
                meta: null,
            })
        }

        const fallbackKey = this.generateFallbackKey(normalizedBuilding)
        if (fallbackKey) {
            heuristics.push({
                type: HEURISTIC_TYPE_FALLBACK,
                value: fallbackKey,
                reliability: 10,
                meta: null,
            })
        }

        return heuristics
    }
}

module.exports = { NominatimSearchProvider }
