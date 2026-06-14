const { DadataSuggestionProvider } = require('@address-service/domains/common/utils/services/suggest/providers/DadataSuggestionProvider')
const { GoogleSuggestionProvider } = require('@address-service/domains/common/utils/services/suggest/providers/GoogleSuggestionProvider')
const { NominatimSuggestionProvider } = require('@address-service/domains/common/utils/services/suggest/providers/NominatimSuggestionProvider')
const { PullentiSuggestionProvider } = require('@address-service/domains/common/utils/services/suggest/providers/PullentiSuggestionProvider')

module.exports = {
    DadataSuggestionProvider,
    GoogleSuggestionProvider,
    NominatimSuggestionProvider,
    PullentiSuggestionProvider,
}
