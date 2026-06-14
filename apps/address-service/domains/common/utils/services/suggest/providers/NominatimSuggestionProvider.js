const get = require('lodash/get')

const conf = require('@open-condo/config')
const { fetch } = require('@open-condo/keystone/fetch')

const { BUILDING_ADDRESS_TYPE } = require('@address-service/domains/common/constants/addressTypes')
const { NOMINATIM_PROVIDER } = require('@address-service/domains/common/constants/providers')
const { AbstractSuggestionProvider } = require('@address-service/domains/common/utils/services/suggest/providers/AbstractSuggestionProvider')

const DEFAULT_NOMINATIM_URL = 'https://nominatim.openstreetmap.org'
const DEFAULT_USER_AGENT = 'condo-address-service'

/**
 * Extract a house number (e.g. "10", "10A", "100") from a free-text address query.
 * OpenStreetMap often has the street but not individual house numbers (especially
 * in PT), so when the user typed a number we attach it to street-level results to
 * produce a building. Postal codes ("1070-079") are stripped first to avoid a
 * false match. Returns the first remaining 1-4 digit token, or null.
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
 * @typedef {Object} NominatimPlace
 * @property {number} place_id
 * @property {string} osm_type
 * @property {number} osm_id
 * @property {string} lat
 * @property {string} lon
 * @property {string} display_name
 * @property {string} type
 * @property {string} addresstype
 * @property {Object} address
 */

/**
 * Free, key-less geocoding via OpenStreetMap Nominatim.
 * @see https://nominatim.org/release-docs/develop/api/Search/
 * Usage policy: max 1 req/s on the public instance, a valid User-Agent is required,
 * and OSM data must be attributed. For higher volume, self-host Nominatim and set
 * NOMINATIM_URL.
 */
class NominatimSuggestionProvider extends AbstractSuggestionProvider {

    constructor (args) {
        super(args)
        this.url = get(conf, 'NOMINATIM_URL', DEFAULT_NOMINATIM_URL).replace(/\/$/, '')
        this.userAgent = get(conf, 'NOMINATIM_USER_AGENT', DEFAULT_USER_AGENT)
        this.email = get(conf, 'NOMINATIM_EMAIL')
        // Optional comma-separated ISO country codes to bias/limit results (e.g. "pt").
        this.countryCodes = get(conf, 'NOMINATIM_COUNTRYCODES')
    }

    getProviderName () {
        return NOMINATIM_PROVIDER
    }

    /**
     * @returns {Promise<NominatimPlace[]>}
     */
    async get ({ query, session = '', context = '', language = '', count = 20, helpers = {} }) {
        const params = new URLSearchParams({
            q: query,
            format: 'jsonv2',
            addressdetails: '1',
            limit: String(Number.isNaN(count) ? 20 : count),
        })
        if (language) params.set('accept-language', language)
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
                // OSM lacks the house node for many streets — if the user typed a
                // number, attach it to street-level results so they become buildings.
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
        }

        return []
    }

    /**
     * @param {NominatimPlace[]} data
     * @returns {NormalizedSuggestion[]}
     */
    normalize (data) {
        return data.map((item) => {
            const hasHouseNumber = Boolean(get(item, ['address', 'house_number']))
            const addresstype = get(item, 'addresstype')
            const isBuilding = hasHouseNumber || ['building', 'house', 'residential'].includes(addresstype)
            return {
                value: item.display_name,
                unrestricted_value: item.display_name,
                rawValue: `nominatim:${get(item, 'osm_type', '')}${get(item, 'osm_id', '')}`,
                data: {},
                provider: {
                    name: NOMINATIM_PROVIDER,
                    rawData: item,
                },
                type: isBuilding ? BUILDING_ADDRESS_TYPE : null,
            }
        })
    }
}

module.exports = { NominatimSuggestionProvider }
