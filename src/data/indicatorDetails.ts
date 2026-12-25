import type { IndicatorDetail, SeriesItem, SourceLink } from '../types';

export const STATIC_INDICATOR_DETAILS: Record<string, IndicatorDetail> = {
  composite_prospect_score: {
    id: 'composite_prospect_score',
    title: 'Cross-Sector Composite Prospect Score',
    subtitle: 'Weighted directional YoY momentum across China’s 11 core sectors',
    whatItMeasures:
      'Summarizes near-term corporate operating momentum across Macroeconomy, 8 major China industries, Personal Debt, and Population & Labor into a single comparable score.',
    calculationMethod:
      'For each non-neutral indicator with weight > 0, take its latest actual YoY delta (% for levels, percentage points for rates), invert sign when polarity is lower_better, clamp to [-25, +25] to avoid single-print distortion, and compute the weighted mean.',
    formula:
      'Score = Σ( clamp(dir_sign × latest_YoY, -25, +25) × weight ) / Σ( weight )\nExpanding: ≥ +2.0 | Stable: -2.0 to +2.0 | Contracting: ≤ -2.0',
    businessImplication:
      'Highlights divergence across China’s dual-speed economy—helping executives compare export/tech/EV momentum against real-estate and household balance-sheet drag.',
    keyThreshold: '+2.0 Expanding · -2.0 Contracting',
    sourceName: 'China Economy Pulse Composite Engine (NBS, PBOC, GAC, BIS, World Bank, SSE/SZSE/HKEX)',
    seriesCode: 'COMPOSITE_SCORE_V1',
    frequency: 'Updated on every ETL run',
    origin: 'Derived from Official & Market Feeds',
    scoringRole: 'Executive Overview Ranking',
    sourceLinks: [
      { label: 'NBS China Portal', url: 'https://data.stats.gov.cn/english/' },
      { label: 'PBOC Statistics', url: 'http://www.pbc.gov.cn/en/3688247/3688975/index.html' },
      { label: 'BIS Data Portal', url: 'https://data.bis.org/' },
      { label: 'World Bank China', url: 'https://data.worldbank.org/country/china' },
    ],
  },
  population_pyramid: {
    id: 'population_pyramid',
    title: 'China Population Pyramid (5-Year Age & Sex Cohorts)',
    subtitle: 'Structural age distribution across 17 five-year cohorts (2000–2025)',
    whatItMeasures:
      'Tracks the exact distribution of China’s ~1.41 billion population by 5-year age group (0–4 through 80+) and sex, comparing current cohorts against the year-2000 historical baseline.',
    calculationMethod:
      'Constructed directly from World Bank / UN World Population Prospects (WPP) 5-year male and female cohort shares multiplied by official male and female totals. The X-axis scale is locked globally across all snapshot years so bar-length shifts remain visually apples-to-apples.',
    formula: 'Cohort Count (M) = Total Sex Population × (Cohort % Share / 100)',
    businessImplication:
      'Illustrates China’s rapid demographic transition: shrinking youth (0–14) and peaking working-age (15–64) cohorts create long-term headwinds for mass housing and entry-level labor supply while driving structural growth in healthcare, automation, and wealth management.',
    keyThreshold: 'Working-Age (15–64) vs. Seniors (65+)',
    specialNote:
      'Annual structural series sourced from UN World Population Prospects via World Bank WDI. Use the Overlay 2000 button to visualize the dramatic 25-year aging shift.',
    sourceName: 'World Bank / UN World Population Prospects (WPP)',
    seriesCode: 'WB / SP.POP.0004..80UP.{MA,FE}.5Y',
    frequency: 'Annual (5-year snapshots 2000–2025)',
    origin: 'World Bank API',
    scoringRole: 'Demographic Structural Hero',
    sourceLinks: [
      {
        label: 'World Bank China Population',
        url: 'https://data.worldbank.org/indicator/SP.POP.TOTL?locations=CN',
      },
      {
        label: 'UN World Population Prospects',
        url: 'https://population.un.org/wpp/',
      },
    ],
  },
  vital_birth_death: {
    id: 'vital_birth_death',
    title: 'China Birth Rate, Death Rate & Natural Growth Rate',
    subtitle: 'Official NBS annual vital rates per 1,000 population (‰)',
    whatItMeasures:
      'Official National Bureau of Statistics (国家统计局 / NBS) annual crude birth rate, crude death rate, and net natural population growth rate per 1,000 residents.',
    calculationMethod:
      'Reported verbatim from the NBS China Statistical Yearbook via DBnomics (NBS/A_A0302). Natural Growth Rate equals Birth Rate minus Death Rate (‰). No estimated or imputed sex splits are applied.',
    formula: 'Natural Growth Rate (‰) = Crude Birth Rate (‰) − Crude Death Rate (‰)',
    businessImplication:
      'When the death rate exceeds the birth rate (negative natural growth since 2022), China’s domestic consumer base begins contracting organically—shifting corporate growth from volume expansion toward productivity, premiumization, and overseas exports.',
    keyThreshold: '0.0‰ = Zero Natural Population Growth',
    specialNote:
      'Annual official NBS release published each January for the preceding calendar year.',
    sourceName: 'National Bureau of Statistics of China (国家统计局 / NBS)',
    seriesCode: 'NBS / A_A0302 (A030201, A030202, A030203)',
    frequency: 'Annual (2016–2025)',
    origin: 'NBS / DBnomics API',
    scoringRole: 'Demographic Vital Monitor',
    sourceLinks: [
      { label: 'DBnomics NBS A_A0302', url: 'https://db.nomics.world/NBS/A_A0302' },
      { label: 'NBS Annual Data Portal', url: 'https://data.stats.gov.cn/english/easyquery.htm?cn=C01' },
    ],
  },
  vital_marriage_divorce: {
    id: 'vital_marriage_divorce',
    title: 'Registered Marriages vs. Divorces (NBS / MCA)',
    subtitle: 'Annual civil registrations in millions of couples and divorce-to-marriage ratio',
    whatItMeasures:
      'Official annual marriage registrations and divorce registrations compiled by China’s Ministry of Civil Affairs (民政部 / MCA) and published in the NBS Statistical Yearbook.',
    calculationMethod:
      'Converts official NBS counts (10,000 couples) into millions of couples and computes the annual Divorce-to-Marriage ratio (%) on the secondary axis.',
    formula: 'Divorce / Marriage Ratio (%) = (Registered Divorces / Registered Marriages) × 100',
    businessImplication:
      'In China, marriage registration is a high-signal leading indicator for household formation, first-time home purchases, home appliances, weddings, and births 12–24 months ahead.',
    keyThreshold: 'Lower marriage registrations signal tighter future housing & baby-goods demand',
    specialNote:
      'China introduced a mandatory 30-day divorce cooling-off period (离婚冷静期) in January 2021 under the Civil Code, causing a structural step-down in 2021 divorces before gradual normalization.',
    sourceName: 'NBS & Ministry of Civil Affairs (民政部 / MCA)',
    seriesCode: 'NBS / A_A0P0C (A0P0C01, A0P0C06)',
    frequency: 'Annual (2016–2024)',
    origin: 'NBS / DBnomics API',
    scoringRole: 'Household Formation Leading Indicator',
    sourceLinks: [
      { label: 'DBnomics NBS A_A0P0C', url: 'https://db.nomics.world/NBS/A_A0P0C' },
      { label: 'Ministry of Civil Affairs (MCA)', url: 'https://www.mca.gov.cn/' },
    ],
  },
};

const CUSTOM_SERIES_NOTES: Record<
  string,
  Partial<Pick<IndicatorDetail, 'whatItMeasures' | 'calculationMethod' | 'formula' | 'businessImplication' | 'keyThreshold' | 'specialNote'>>
> = {
  cn_gdp_growth: {
    whatItMeasures:
      'Official National Bureau of Statistics (国家统计局 / NBS) cumulative year-to-date real GDP growth rate (constant prices) across Primary, Secondary, and Tertiary industries.',
    businessImplication:
      'Anchors Beijing’s annual growth target (~5.0%) and calibrates expectations for fiscal stimulus, corporate revenue growth, and tax receipts.',
    keyThreshold: '~5.0% Official Annual Growth Target',
    specialNote:
      'Reported quarterly on a cumulative YTD basis (Q1, Q1–Q2, Q1–Q3, Full Year) per standard NBS convention.',
  },
  cn_cpi_yoy: {
    whatItMeasures:
      'Official NBS nationwide headline Consumer Price Index year-on-year % change across food, housing, transport, services, and healthcare.',
    businessImplication:
      'Low or negative CPI indicates weak domestic pricing power and elevated real borrowing costs, pressuring consumer margins while giving PBOC room to ease.',
    keyThreshold: '2.0%–3.0% Healthy Demand Range · <0% Deflation Risk',
  },
  cn_pboc_lpr_1y: {
    whatItMeasures:
      'People’s Bank of China (中国人民银行 / PBOC) 1-Year Loan Prime Rate (贷款市场报价利率 / LPR), quoted monthly by 20 designated commercial banks.',
    businessImplication:
      'Serves as the primary pricing anchor for new corporate working-capital and short-term bank loans across China.',
    keyThreshold: 'Cuts lower corporate debt-service costs; narrow bank NIM if deposit rates lag',
  },
  cn_pboc_lpr_5y: {
    whatItMeasures:
      'People’s Bank of China (中国人民银行 / PBOC) 5-Year Loan Prime Rate (5年期以上LPR), the nationwide benchmark for residential mortgages and long-term project loans.',
    businessImplication:
      'Direct lever for residential housing affordability and existing homeowner mortgage repricing (typically resetting each January).',
    keyThreshold: 'Lower 5Y LPR reduces household mortgage burden',
  },
  cn_mfg_pmi: {
    whatItMeasures:
      'Official NBS Manufacturing Purchasing Managers’ Index (制造业采购经理指数) surveying ~3,200 industrial enterprises across output, new orders, inventories, and employment.',
    businessImplication:
      'The earliest monthly pulse of China’s industrial cycle; readings sustained above 50 indicate expanding factory orders and restocking.',
    keyThreshold: '50.0 = Neutral (>50 Expanding, <50 Contracting)',
  },
  cn_nonmfg_pmi: {
    whatItMeasures:
      'Official NBS Non-Manufacturing Business Activity Index (非制造业商务活动指数) covering retail, catering, travel, finance, tech services, and construction.',
    businessImplication:
      'Tracks China’s services-led employment engine and domestic consumer footfall recovery.',
    keyThreshold: '50.0 = Neutral (>50 Expanding, <50 Contracting)',
  },
  cn_ppi_yoy: {
    whatItMeasures:
      'Official NBS Producer Price Index (工业生产者出厂价格指数 / PPI) measuring factory-gate price changes across mining, raw materials, and manufactured goods.',
    businessImplication:
      'Strongly correlated with industrial corporate profit margins; prolonged negative PPI signals upstream overcapacity and price competition ("involution" / 内卷).',
    keyThreshold: '0.0% = Factory-Gate Pricing Breakeven',
  },
  cn_tier1_new_home: {
    whatItMeasures:
      'Equal-weighted arithmetic average of NBS 70-City New Commercial Residential Home Price YoY % across China’s four Tier-1 cities: Beijing (北京), Shanghai (上海), Shenzhen (深圳), and Guangzhou (广州).',
    formula: 'Tier-1 Avg YoY (%) = mean(Beijing, Shanghai, Shenzhen, Guangzhou Index − 100)',
    businessImplication:
      'Tier-1 cities lead China’s property stabilization cycle; a turnaround in Tier-1 prices is widely viewed as a prerequisite for broader household wealth confidence.',
    keyThreshold: '0.0% = Price Stabilization Floor',
  },
  cn_tier1_secondary_home: {
    whatItMeasures:
      'Equal-weighted arithmetic average of NBS 70-City Second-Hand (Existing) Residential Home Price YoY % across Beijing, Shanghai, Shenzhen, and Guangzhou.',
    formula: 'Tier-1 Avg YoY (%) = mean(Beijing, Shanghai, Shenzhen, Guangzhou Index − 100)',
    businessImplication:
      'Because existing-home prices face fewer developer price-floor controls than new builds, secondary prices provide the cleanest market-clearing gauge of housing demand.',
    keyThreshold: '0.0% = Market-Clearing Stabilization',
  },
  cn_bis_real_house_price: {
    whatItMeasures:
      'BIS inflation-adjusted residential property price index for China (2010 = 100), harmonized from NBS official housing statistics.',
    businessImplication:
      'Shows long-run real housing wealth accumulation and post-2021 balance-sheet adjustment across Chinese households.',
    specialNote:
      'BIS international property series publish with an inherent ~2–3 quarter reporting lag; pair with the monthly NBS Tier-1 indices for timely turning points.',
  },
  cn_hh_debt_gdp: {
    whatItMeasures:
      'Bank for International Settlements (BIS) total credit to Chinese households and NPISHs expressed as a percentage of nominal GDP.',
    businessImplication:
      'Higher household leverage (~60% of GDP) leaves consumers more sensitive to home-price declines and income shocks, constraining discretionary spending unless offset by mortgage rate cuts.',
    keyThreshold: 'Stabilizing / declining ratio signals household deleveraging',
    specialNote:
      'BIS quarterly credit-to-GDP statistics publish with a standard global harmonization lag.',
  },
  cn_private_dsr: {
    whatItMeasures:
      'BIS Debt Service Ratio (DSR) capturing the share of private non-financial sector income absorbed by scheduled principal and interest repayments.',
    businessImplication:
      'Directly measures cash-flow squeeze on Chinese borrowers; PBOC LPR cuts and debt swaps work to pull DSR lower over time.',
    keyThreshold: 'Lower DSR = Lower Credit Stress',
    specialNote: 'BIS publishes aggregate private non-financial DSR (`Q.CN.P`) for China.',
  },
  cn_credit_gap: {
    whatItMeasures:
      'BIS Credit-to-GDP Gap: deviation of private non-financial credit-to-GDP from its one-sided Hodrick-Prescott long-term trend (in percentage points).',
    businessImplication:
      'Basel III macroprudential early-warning indicator; readings above +10 pp signal credit overheating, while negative readings indicate cyclical credit cooling and room for policy easing.',
    keyThreshold: '0 pp = Long-Run Trend · +10 pp = Basel III Warning',
  },
  cn_fertility_rate: {
    whatItMeasures:
      'Total Fertility Rate (TFR): average number of children a woman would bear over her lifetime under current age-specific fertility rates.',
    businessImplication:
      'At ~1.0 births per woman—less than half the 2.1 replacement rate—China faces rapid cohort shrinkage affecting long-run education, housing, consumer goods, and pension economics.',
    keyThreshold: '2.1 = Natural Replacement Threshold',
  },
  cn_customs_exports: {
    whatItMeasures:
      'Official General Administration of Customs (海关总署 / GAC) monthly merchandise exports in USD Billions.',
    businessImplication:
      'Exports—led by EVs, lithium batteries, solar modules, electronics, and machinery—have been a primary offset to soft domestic property activity, though exposed to tariff cycles.',
  },
  cn_m2_supply: {
    whatItMeasures:
      'People’s Bank of China (中国人民银行 / PBOC) broad money supply (M2: cash in circulation plus demand, time, and savings deposits) in RMB Trillions.',
    businessImplication:
      'Gauges aggregate liquidity in the Chinese financial system; watch M2 growth relative to nominal GDP and loan demand to assess monetary transmission efficiency.',
  },
  cn_fx_reserves: {
    whatItMeasures:
      'State Administration of Foreign Exchange (国家外汇管理局 / SAFE) monthly official foreign currency reserves in USD Trillions.',
    businessImplication:
      'Maintained above US$3.0 Trillion, providing a formidable sovereign liquidity shield supporting CNY stability and cross-border trade settlement.',
    keyThreshold: 'US$3.0 Trillion Psychological Stability Buffer',
  },
  cn_business_climate: {
    whatItMeasures:
      'Official NBS quarterly Enterprise Business Climate Index (企业景气指数) surveying corporate executives on current operations and forward expectations.',
    businessImplication:
      'Readings above 100 indicate net executive optimism across industrial, service, and construction corporates.',
    keyThreshold: '100 = Neutral (>100 Optimistic, <100 Pessimistic)',
  },
};

const SERIES_SOURCE_LINKS: Record<string, SourceLink[]> = {
  cn_gdp_growth: [
    { label: 'NBS Quarterly Data Portal', url: 'https://data.stats.gov.cn/english/easyquery.htm?cn=B01' },
    { label: 'EastMoney NBS GDP Table', url: 'https://data.eastmoney.com/cjsj/gdp.html' },
  ],
  cn_cpi_yoy: [
    { label: 'NBS Monthly Data Portal', url: 'https://data.stats.gov.cn/english/easyquery.htm?cn=A01' },
    { label: 'EastMoney NBS CPI Table', url: 'https://data.eastmoney.com/cjsj/cpi.html' },
  ],
  cn_ppi_yoy: [
    { label: 'NBS Monthly Data Portal', url: 'https://data.stats.gov.cn/english/easyquery.htm?cn=A01' },
    { label: 'EastMoney NBS PPI Table', url: 'https://data.eastmoney.com/cjsj/ppi.html' },
  ],
  cn_pboc_lpr_1y: [
    { label: 'PBOC LPR Official Portal', url: 'http://www.pbc.gov.cn/en/3688229/3688335/3730270/index.html' },
    { label: 'EastMoney PBOC LPR History', url: 'https://data.eastmoney.com/cjsj/globalRateLPR.html' },
  ],
  cn_pboc_lpr_5y: [
    { label: 'PBOC LPR Official Portal', url: 'http://www.pbc.gov.cn/en/3688229/3688335/3730270/index.html' },
    { label: 'EastMoney PBOC LPR History', url: 'https://data.eastmoney.com/cjsj/globalRateLPR.html' },
  ],
  cn_usd_cny: [
    {
      label: 'ECB CNY Reference Rate',
      url: 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-cny.en.html',
    },
    { label: 'Frankfurter FX API', url: 'https://www.frankfurter.app/' },
  ],
  cn_csi300_proxy: [
    { label: 'CSI 300 Official Page', url: 'https://www.csindex.com.cn/en/indices/index-detail/000300' },
    { label: 'Yahoo Finance 000300.SS', url: 'https://finance.yahoo.com/quote/000300.SS/' },
  ],
  cn_business_climate: [
    { label: 'NBS Quarterly Data Portal', url: 'https://data.stats.gov.cn/english/easyquery.htm?cn=B01' },
    { label: 'EastMoney Business Climate Table', url: 'https://data.eastmoney.com/cjsj/qyjqzs.html' },
  ],
  cn_mfg_pmi: [
    { label: 'NBS Monthly Data Portal', url: 'https://data.stats.gov.cn/english/easyquery.htm?cn=A01' },
    { label: 'EastMoney NBS PMI Table', url: 'https://data.eastmoney.com/cjsj/pmi.html' },
  ],
  cn_nonmfg_pmi: [
    { label: 'NBS Monthly Data Portal', url: 'https://data.stats.gov.cn/english/easyquery.htm?cn=A01' },
    { label: 'EastMoney NBS PMI Table', url: 'https://data.eastmoney.com/cjsj/pmi.html' },
  ],
  cn_fai_yoy: [
    { label: 'NBS Monthly Data Portal', url: 'https://data.stats.gov.cn/english/easyquery.htm?cn=A01' },
    { label: 'EastMoney NBS FAI Table', url: 'https://data.eastmoney.com/cjsj/gdzctz.html' },
  ],
  cn_customs_exports: [
    { label: 'China Customs Statistics', url: 'http://english.customs.gov.cn/statics/report/monthly.html' },
    { label: 'EastMoney GAC Trade Table', url: 'https://data.eastmoney.com/cjsj/hgjck.html' },
  ],
  cn_trade_balance: [
    { label: 'China Customs Statistics', url: 'http://english.customs.gov.cn/statics/report/monthly.html' },
    { label: 'EastMoney GAC Trade Table', url: 'https://data.eastmoney.com/cjsj/hgjck.html' },
  ],
  cn_tier1_new_home: [
    { label: 'NBS 70-City Monthly Data', url: 'https://data.stats.gov.cn/english/easyquery.htm?cn=A01' },
    { label: 'EastMoney 70-City Home Prices', url: 'https://data.eastmoney.com/cjsj/newhouse.html' },
  ],
  cn_tier1_secondary_home: [
    { label: 'NBS 70-City Monthly Data', url: 'https://data.stats.gov.cn/english/easyquery.htm?cn=A01' },
    { label: 'EastMoney 70-City Home Prices', url: 'https://data.eastmoney.com/cjsj/newhouse.html' },
  ],
  cn_retail_sales: [
    { label: 'NBS Monthly Data Portal', url: 'https://data.stats.gov.cn/english/easyquery.htm?cn=A01' },
    { label: 'EastMoney Retail Sales Table', url: 'https://data.eastmoney.com/cjsj/xfp.html' },
  ],
  cn_retail_yoy: [
    { label: 'NBS Monthly Data Portal', url: 'https://data.stats.gov.cn/english/easyquery.htm?cn=A01' },
    { label: 'EastMoney Retail Sales Table', url: 'https://data.eastmoney.com/cjsj/xfp.html' },
  ],
  cn_m2_supply: [
    { label: 'PBOC Monetary Statistics', url: 'http://www.pbc.gov.cn/en/3688247/3688975/index.html' },
    { label: 'EastMoney PBOC M2 Table', url: 'https://data.eastmoney.com/cjsj/hbgyl.html' },
  ],
  cn_new_rmb_loans: [
    { label: 'PBOC Monetary Statistics', url: 'http://www.pbc.gov.cn/en/3688247/3688975/index.html' },
    { label: 'EastMoney PBOC New Loans', url: 'https://data.eastmoney.com/cjsj/xzxda.html' },
  ],
  cn_fx_reserves: [
    { label: 'SAFE Official Reserves', url: 'https://www.safe.gov.cn/en/DataandStatistics/index.html' },
    { label: 'EastMoney FX & Gold Table', url: 'https://data.eastmoney.com/cjsj/hjwh.html' },
  ],
  local_caam_nev_sales: [{ label: 'CAAM Official Portal', url: 'http://www.caam.org.cn/' }],
  local_nfra_bank_npl: [{ label: 'NFRA Official Portal', url: 'https://www.nfra.gov.cn/' }],
  local_pboc_hh_loans: [
    { label: 'PBOC Financial Statistics', url: 'http://www.pbc.gov.cn/diaochatongjisi/' },
  ],
  local_scfi_freight: [
    { label: 'Shanghai Shipping Exchange (SCFI)', url: 'https://en.sse.net.cn/indices/scfinew.jsp' },
  ],
  local_nbs_urban_unemp: [
    { label: 'NBS Monthly Data Portal', url: 'https://data.stats.gov.cn/english/easyquery.htm?cn=A01' },
  ],
};

function resolveSourceLinks(series: SeriesItem): SourceLink[] {
  if (SERIES_SOURCE_LINKS[series.id]) {
    return SERIES_SOURCE_LINKS[series.id];
  }

  // World Bank WDI indicators: "WB / <INDICATOR_CODE>"
  if (series.sourceCode.startsWith('WB / ')) {
    const code = series.sourceCode.replace('WB / ', '').trim();
    return [
      {
        label: `World Bank (${code})`,
        url: `https://data.worldbank.org/indicator/${encodeURIComponent(code)}?locations=CN`,
      },
      {
        label: 'World Bank JSON API',
        url: `https://api.worldbank.org/v2/country/CHN/indicator/${encodeURIComponent(code)}?format=json`,
      },
    ];
  }

  // BIS series: direct BIS SDMX v2 CSV API + BIS Bulk CSV + BIS Data Portal
  if (series.sourceCode.startsWith('BIS / ')) {
    const parts = series.sourceCode.split('/').map((p) => p.trim());
    if (parts.length >= 3) {
      const dataset = parts[1];
      const code = parts[2];
      const version = dataset === 'WS_TC' ? '2.0' : '1.0';
      return [
        {
          label: `BIS SDMX v2 CSV (${code})`,
          url: `https://stats.bis.org/api/v2/data/dataflow/BIS/${encodeURIComponent(dataset)}/${version}/${encodeURIComponent(code)}?format=csv`,
        },
        {
          label: `BIS Bulk CSV (${dataset})`,
          url: `https://data.bis.org/static/bulk/${encodeURIComponent(dataset)}_csv_col.zip`,
        },
        {
          label: 'BIS Data Portal',
          url: 'https://data.bis.org/',
        },
      ];
    }
  }

  // NBS Yearbook series via DBnomics: "NBS / <DATASET> / <SERIES_CODE>"
  if (series.sourceCode.startsWith('NBS / ') && series.origin.includes('DBnomics')) {
    const parts = series.sourceCode.split('/').map((p) => p.trim());
    if (parts.length >= 3) {
      const dataset = parts[1];
      const code = parts[2];
      return [
        {
          label: `DBnomics NBS (${code})`,
          url: `https://db.nomics.world/NBS/${encodeURIComponent(dataset)}/${encodeURIComponent(code)}`,
        },
        {
          label: 'NBS Annual Data Portal',
          url: 'https://data.stats.gov.cn/english/easyquery.htm?cn=C01',
        },
      ];
    }
  }

  // Blended China Equity Baskets: direct quote links for every constituent
  if (series.constituents && series.constituents.length > 0) {
    return series.constituents.map((c) => ({
      label: `${c.ticker} (${c.symbol})`,
      url: `https://finance.yahoo.com/quote/${encodeURIComponent(c.symbol)}/`,
    }));
  }

  return [{ label: 'NBS China Portal', url: 'https://data.stats.gov.cn/english/' }];
}

export function getIndicatorDetail(series: SeriesItem): IndicatorDetail {
  const custom = CUSTOM_SERIES_NOTES[series.id];
  const isEquityBasket = Boolean(series.constituents && series.constituents.length > 0);

  const polarityExplain =
    series.polarity === 'higher_better'
      ? 'Higher YoY growth contributes positively to the sector Composite Prospect Score.'
      : series.polarity === 'lower_better'
        ? 'Lower readings / negative YoY change contribute positively to the sector Composite Prospect Score (stress/cost indicator).'
        : 'Tracked as macro context (weight = 0; neutral in composite scoring).';

  const defaultMeasures = isEquityBasket
    ? `Equal-weighted total-return equity index (Base 2019 = 100) tracking ${series.constituents!
        .map((c) => `${c.ticker} (${c.symbol})`)
        .join(', ')}.`
    : `${series.title} (${series.unit}) — ${series.subtitle}.`;

  const defaultCalc = isEquityBasket
    ? 'Each constituent’s monthly backward-adjusted closing price is normalized to its 2019 average = 100 (ensuring currency-neutral blending across CNY A-shares and HKD HKEX equities), then averaged equally across active members.'
    : series.isRate
      ? 'Official published rate/ratio series. YoY and MoM/QoQ changes are computed as exact percentage-point (pp) differences.'
      : 'Official published level series. YoY and MoM/QoQ changes are computed as exact percentage (%) changes relative to the prior-year or prior-period observation.';

  const defaultFormula = isEquityBasket
    ? 'Basket_t = mean_i( 100 × AdjClose_{i,t} / mean(AdjClose_{i,2019}) )'
    : series.isRate
      ? 'YoY (pp) = Value_t − Value_{t-1yr}'
      : 'YoY (%) = ((Value_t − Value_{t-1yr}) / |Value_{t-1yr}|) × 100';

  const defaultImplication = isEquityBasket
    ? 'Forward-looking market pricing of corporate earnings, policy catalysts, and capital flows across China’s listed sector bellwethers.'
    : `${polarityExplain} Monitor turning points alongside curated China policy overlays.`;

  return {
    id: series.id,
    title: series.title,
    subtitle: series.subtitle,
    whatItMeasures: custom?.whatItMeasures ?? defaultMeasures,
    calculationMethod: custom?.calculationMethod ?? defaultCalc,
    formula: custom?.formula ?? defaultFormula,
    businessImplication: custom?.businessImplication ?? defaultImplication,
    keyThreshold: custom?.keyThreshold,
    specialNote:
      custom?.specialNote ??
      (series.freshness === 'structural'
        ? 'Annual structural statistical series published by international or national yearbook agencies (standard 1–2 year publication lag).'
        : undefined),
    sourceName: series.sourceName,
    seriesCode: series.sourceCode,
    frequency: `${series.frequency.charAt(0).toUpperCase()}${series.frequency.slice(1)}`,
    origin: series.origin,
    scoringRole:
      series.weight > 0
        ? `Weighted (${series.weight.toFixed(1)}× · ${
            series.polarity === 'higher_better' ? 'Higher = Better' : 'Lower = Better'
          })`
        : 'Contextual Monitor (0.0× Neutral)',
    sourceLinks: resolveSourceLinks(series),
  };
}
