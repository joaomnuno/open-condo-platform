const { DadataSearchProvider } = require('@address-service/domains/common/utils/services/search/providers/DadataSearchProvider')
const { GoogleSearchProvider } = require('@address-service/domains/common/utils/services/search/providers/GoogleSearchProvider')
const { NominatimSearchProvider } = require('@address-service/domains/common/utils/services/search/providers/NominatimSearchProvider')
const { PullentiSearchProvider } = require('@address-service/domains/common/utils/services/search/providers/PullentiSearchProvider')

module.exports = {
    DadataSearchProvider,
    GoogleSearchProvider,
    NominatimSearchProvider,
    PullentiSearchProvider,
}
