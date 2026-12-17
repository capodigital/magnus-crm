// Meta Cloud API, USD base list effective 2026-10-01. Unit = 1/10000 USD.
// https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing
// Marketing, service/utility/authentication, optional international authentication.
const rates: Record<string, number[]> = {
  AR: [618, 260],
  BD: [732, 37, 960],
  BR: [625, 68],
  CL: [889, 200],
  CO: [125, 8],
  EG: [644, 36, 650],
  FR: [859, 300],
  DE: [1365, 550],
  HK: [732, 260],
  HU: [860, 350],
  IN: [118, 14, 304],
  ID: [411, 250, 1360],
  IL: [353, 53],
  IQ: [341, 79, 1280],
  IT: [795, 300],
  KZ: [604, 180, 1600],
  KW: [792, 440, 1200],
  MY: [860, 140, 418],
  MX: [397, 85],
  MA: [414, 230, 811],
  NP: [732, 34, 1120],
  NL: [1597, 500],
  NG: [516, 67, 750],
  OM: [341, 247, 600],
  PK: [473, 150, 750],
  PE: [703, 300],
  PL: [366, 122],
  QA: [341, 120],
  RO: [860, 290],
  RU: [802, 400],
  SA: [576, 107, 598],
  SG: [732, 160],
  LK: [732, 20, 1440],
  ZA: [379, 95, 200],
  ES: [707, 200],
  TR: [109, 9],
  UA: [860, 298, 746],
  AE: [576, 157, 510],
  GB: [635, 220],
  NA: [250, 34],
  AFR: [225, 40],
  APAC: [842, 113],
  CEE: [860, 212],
  WE: [592, 171],
  LATAM: [740, 113],
  ME: [392, 91],
  OTH: [604, 77]
}

const prefixes: Record<string, string[]> = {
  '1': ['NA', 'NA'],
  '7': ['RU', 'RU'],
  '20': ['EG', 'EG'],
  '27': ['ZA', 'ZA'],
  '30': ['GR', 'CEE'],
  '31': ['NL', 'NL'],
  '32': ['BE', 'WE'],
  '33': ['FR', 'FR'],
  '34': ['ES', 'ES'],
  '36': ['HU', 'HU'],
  '39': ['IT', 'IT'],
  '40': ['RO', 'RO'],
  '41': ['CH', 'WE'],
  '43': ['AT', 'WE'],
  '44': ['GB', 'GB'],
  '45': ['DK', 'WE'],
  '46': ['SE', 'WE'],
  '47': ['NO', 'WE'],
  '48': ['PL', 'PL'],
  '49': ['DE', 'DE'],
  '51': ['PE', 'PE'],
  '52': ['MX', 'MX'],
  '54': ['AR', 'AR'],
  '55': ['BR', 'BR'],
  '56': ['CL', 'CL'],
  '57': ['CO', 'CO'],
  '58': ['VE', 'LATAM'],
  '60': ['MY', 'MY'],
  '61': ['AU', 'APAC'],
  '62': ['ID', 'ID'],
  '63': ['PH', 'APAC'],
  '64': ['NZ', 'APAC'],
  '65': ['SG', 'SG'],
  '66': ['TH', 'APAC'],
  '76': ['KZ', 'KZ'],
  '77': ['KZ', 'KZ'],
  '81': ['JP', 'APAC'],
  '84': ['VN', 'APAC'],
  '86': ['CN', 'APAC'],
  '90': ['TR', 'TR'],
  '91': ['IN', 'IN'],
  '92': ['PK', 'PK'],
  '93': ['AF', 'APAC'],
  '94': ['LK', 'LK'],
  '211': ['SS', 'AFR'],
  '212': ['MA', 'MA'],
  '213': ['DZ', 'AFR'],
  '216': ['TN', 'AFR'],
  '218': ['LY', 'AFR'],
  '220': ['GM', 'AFR'],
  '221': ['SN', 'AFR'],
  '222': ['MR', 'AFR'],
  '223': ['ML', 'AFR'],
  '225': ['CI', 'AFR'],
  '226': ['BF', 'AFR'],
  '227': ['NE', 'AFR'],
  '228': ['TG', 'AFR'],
  '229': ['BJ', 'AFR'],
  '231': ['LR', 'AFR'],
  '232': ['SL', 'AFR'],
  '233': ['GH', 'AFR'],
  '234': ['NG', 'NG'],
  '235': ['TD', 'AFR'],
  '237': ['CM', 'AFR'],
  '241': ['GA', 'AFR'],
  '242': ['CG', 'AFR'],
  '244': ['AO', 'AFR'],
  '245': ['GW', 'AFR'],
  '249': ['SD', 'AFR'],
  '250': ['RW', 'AFR'],
  '251': ['ET', 'AFR'],
  '252': ['SO', 'AFR'],
  '254': ['KE', 'AFR'],
  '255': ['TZ', 'AFR'],
  '256': ['UG', 'AFR'],
  '257': ['BI', 'AFR'],
  '258': ['MZ', 'AFR'],
  '260': ['ZM', 'AFR'],
  '261': ['MG', 'AFR'],
  '263': ['ZW', 'AFR'],
  '264': ['NA', 'AFR'],
  '265': ['MW', 'AFR'],
  '266': ['LS', 'AFR'],
  '267': ['BW', 'AFR'],
  '268': ['SZ', 'AFR'],
  '291': ['ER', 'AFR'],
  '351': ['PT', 'WE'],
  '353': ['IE', 'WE'],
  '355': ['AL', 'CEE'],
  '358': ['FI', 'WE'],
  '359': ['BG', 'CEE'],
  '370': ['LT', 'CEE'],
  '371': ['LV', 'CEE'],
  '373': ['MD', 'CEE'],
  '374': ['AM', 'CEE'],
  '375': ['BY', 'CEE'],
  '380': ['UA', 'UA'],
  '381': ['RS', 'CEE'],
  '385': ['HR', 'CEE'],
  '386': ['SI', 'CEE'],
  '389': ['MK', 'CEE'],
  '420': ['CZ', 'CEE'],
  '421': ['SK', 'CEE'],
  '502': ['GT', 'LATAM'],
  '503': ['SV', 'LATAM'],
  '504': ['HN', 'LATAM'],
  '505': ['NI', 'LATAM'],
  '506': ['CR', 'LATAM'],
  '507': ['PA', 'LATAM'],
  '509': ['HT', 'LATAM'],
  '591': ['BO', 'LATAM'],
  '593': ['EC', 'LATAM'],
  '595': ['PY', 'LATAM'],
  '598': ['UY', 'LATAM'],
  '675': ['PG', 'APAC'],
  '852': ['HK', 'HK'],
  '855': ['KH', 'APAC'],
  '856': ['LA', 'APAC'],
  '880': ['BD', 'BD'],
  '886': ['TW', 'APAC'],
  '961': ['LB', 'ME'],
  '962': ['JO', 'ME'],
  '964': ['IQ', 'IQ'],
  '965': ['KW', 'KW'],
  '966': ['SA', 'SA'],
  '967': ['YE', 'ME'],
  '968': ['OM', 'OM'],
  '971': ['AE', 'AE'],
  '972': ['IL', 'IL'],
  '973': ['BH', 'ME'],
  '974': ['QA', 'QA'],
  '976': ['MN', 'APAC'],
  '977': ['NP', 'NP'],
  '992': ['TJ', 'APAC'],
  '993': ['TM', 'APAC'],
  '994': ['AZ', 'CEE'],
  '995': ['GE', 'CEE'],
  '998': ['UZ', 'APAC'],
  '1658': ['JM', 'LATAM'],
  '1787': ['PR', 'LATAM'],
  '1809': ['DO', 'LATAM'],
  '1829': ['DO', 'LATAM'],
  '1849': ['DO', 'LATAM'],
  '1876': ['JM', 'LATAM'],
  '1939': ['PR', 'LATAM']
}

export function destination(recipient: string | null) {
  const number = recipient?.replace(/\D/g, '') ?? ''

  if (!/^[1-9]\d{6,14}$/.test(number)) return { market: 'UNKNOWN', region: '' }

  for (let length = 4; length > 0; length--) {
    const result = prefixes[number.slice(0, length)]

    if (result) return { market: result[0], region: result[1] }
  }

  return { market: 'OTH', region: 'OTH' }
}

export function estimate(recipient: string | null, category: string) {
  const { market, region } = destination(recipient)
  const rate = rates[region]

  if (!rate) return { market, costUnits: null }

  const index =
    category === 'MARKETING'
      ? 0
      : ['SERVICE', 'UTILITY', 'AUTHENTICATION'].includes(category)
        ? 1
        : category === 'AUTHENTICATION_INTERNATIONAL'
          ? 2
          : -1

  return { market, costUnits: rate[index] ?? null }
}

export function classify(pricing: unknown) {
  if (!pricing || typeof pricing !== 'object') return 'UNKNOWN'
  const { type, billable } = pricing as Record<string, unknown>

  if (typeof type === 'string') {
    if (type === 'regular') return 'PAID'
    if (type === 'free_entry_point') return 'FREE_ENTRY'
    if (type === 'free_customer_service') return 'FREE'

    return 'UNKNOWN'
  }

  return billable === true ? 'PAID' : billable === false ? 'FREE' : 'UNKNOWN'
}
