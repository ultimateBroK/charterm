import type { Locale } from "./locale";

/**
 * UI chrome dictionary only.
 * Keep market jargon (FVG, OTE, BOS, SMA, UTC…) as universal abbreviations.
 * All navigation, actions, status, and section titles must be fully localized.
 */
export type Messages = {
  nav: {
    secExecution: string;
    secQuant: string;
    secIntelligence: string;
    secAiHub: string;
    secSpaces: string;
    secMarket: string;
    secAnalytics: string;
    secTrading: string;
    secWorkspace: string;
    terminal: string;
    macro: string;
    portfolio: string;
    knowledge: string;
    workspace: string;
    blogSpace: string;
    blog: string;
    overview: string;
    watchlist: string;
    analyze: string;
    forecast: string;
    backtest: string;
    corr: string;
    calendar: string;
    sessions: string;
    zen: string;
    chat: string;
    canvas: string;
    notebook: string;
    mirrorsEdge: string;
    academy: string;
    mt5: string;
    desk: string;
    primary: string;
  };
  common: {
    refresh: string;
    askChat: string;
    askInChat: string;
    chat: string;
    loading: string;
    pair: string;
    timeframe: string;
    edit: string;
    done: string;
    save: string;
    saving: string;
    expandNav: string;
    collapseNav: string;
    openMenu: string;
    navigation: string;
    educational: string;
    fullList: string;
    details: string;
    all: string;
    none: string;
    now: string;
    quiet: string;
    error: string;
    unavailable: string;
    focus: string;
    symbols: string;
    next: string;
  };
  settings: {
    title: string;
    description: string;
    ariaLabel: string;
    model: string;
    thinking: string;
    thinkingHint: string;
    thinkingBadge: string;
    appearance: string;
    appearanceHint: string;
    language: string;
    languageHint: string;
    dataSource: string;
    dataSourceHint: string;
    dataSourceDuka: string;
    dataSourceDukaHint: string;
    dataSourceGate: string;
    dataSourceGateHint: string;
    dataSourceSaving: string;
    dataSourceSaved: string;
    dataSourceError: string;
    phaseNote: string;
    weatherNote: string;
    lightMode: string;
    darkMode: string;
  };
  analyze: {
    title: string;
    description: string;
    tabChart: string;
    tabSmc: string;
    tabSplit: string;
    layoutAria: string;
    loadingSeries: string;
    loadingSmc: string;
    seriesUnavailable: string;
    smcUnavailable: string;
    smcTitle: string;
    indicators: string;
    indLevels: string;
    indOsc: string;
    emaTitle: string;
    emaBull: string;
    emaBear: string;
    emaMixed: string;
    emaInsufficient: string;
    priceAbove: string;
    priceBelow: string;
    rsiOverbought: string;
    rsiOversold: string;
    rsiNeutral: string;
    macdBullCross: string;
    macdBearCross: string;
    macdNoCross: string;
    adxWeak: string;
    adxModerate: string;
    adxStrong: string;
    adxVeryStrong: string;
    adxBiasBull: string;
    adxBiasBear: string;
    adxBiasNeutral: string;
    atrHint: string;
    bbAbove: string;
    bbBelow: string;
    bbInside: string;
    divTitle: string;
    divNone: string;
    divBullishReg: string;
    divBearishReg: string;
    divBullishHid: string;
    divBearishHid: string;
    biasTitle: string;
    levelsTitle: string;
    structureTitle: string;
    modelBrief: string;
    aiTitle: string;
    aiDescription: string;
    aiRun: string;
    aiRerun: string;
    aiLoading: string;
    aiLoadingHint: string;
    aiIdleHint: string;
    aiFailed: string;
    aiDisclaimer: string;
    signalBuy: string;
    signalSell: string;
    signalWait: string;
    signalBuyShort: string;
    signalSellShort: string;
    signalWaitShort: string;
    confidence: string;
    confidenceLow: string;
    confidenceMedium: string;
    confidenceHigh: string;
    reasons: string;
    risks: string;
    confluence: string;
    tradePlan: string;
    planBias: string;
    planEntry: string;
    planInvalidation: string;
    planTargets: string;
    planManage: string;
    dataUsed: string;
    dataMissing: string;
    deskScore: string;
    stanceBull: string;
    stanceBear: string;
    stanceNeutral: string;
    stanceMixed: string;
    watchLevels: string;
    showDetails: string;
    hideDetails: string;
    rawTech: string;
    mtfHtf: string;
    mtfLtf: string;
    mtfConfluence: string;
    mtfHtfZone: string;
    mtfHtfStruct: string;
    mtfLtfStruct: string;
    obActive: string;
    obBreaker: string;
    heroZone: string;
    presetClean: string;
    presetTrend: string;
    presetWave: string;
    presetLevels: string;
    presetPa: string;
    presetSmc: string;
    presetFull: string;
    indPa: string;
    overlays: string;
    profileSaveAs: string;
    profileSave: string;
    profileUpdate: string;
    profileDelete: string;
    profileName: string;
    profileEdited: string;
    detailsTitle: string;
    detailsDescription: string;
    tabBias: string;
    tabLevels: string;
    tabEma: string;
    tabOsc: string;
    tabStructure: string;
  };
  snapshot: {
    last: string;
    chg: string;
    range: string;
    vol: string;
    sma: string;
    trend: string;
    bars: string;
    cache: string;
  };
  smc: {
    zone: string;
    pos: string;
    impulse: string;
    structure: string;
    fvg: string;
    orderBlock: string;
    liquidity: string;
    nearS: string;
    nearR: string;
    emptyTitle: string;
    emptyBody: string;
    rangeLow: string;
    rangeHigh: string;
    discount: string;
    premium: string;
    equilibrium: string;
  };
  chart: {
    up: string;
    down: string;
  };
  forecast: {
    title: string;
    description: string;
    direction: string;
    accuracy: string;
    accuracySamples: string;
    r: string;
    r2: string;
    projectedPrice: string;
    confidence: string;
    fitLength: string;
    autoLength: string;
    forecastBars: string;
    forecastZone: string;
    up: string;
    down: string;
    flat: string;
    high: string;
    medium: string;
    low: string;
    failed: string;
    disclaimer: string;
  };
  mt5Monitor: {
    title: string;
    description: string;
    readOnlyBadge: string;
    mcpDirectBadge: string;
    disconnectedBadge: string;
    autoRefresh: string;
    refreshNow: string;
    off: string;
    tabPositions: string;
    tabIntegrations: string;
    tabMcp: string;
    tabTelegram: string;
    tabGuide: string;
    balanceEquity: string;
    initialBalance: string;
    floatingPnl: string;
    vsBalance: string;
    freeMargin: string;
    usedMargin: string;
    marginLevel: string;
    noPositions: string;
    openPositionsTitle: string;
    totalLots: string;
    searchPlaceholder: string;
    totalPnl: string;
    ticket: string;
    symbol: string;
    type: string;
    volume: string;
    openPrice: string;
    currentPrice: string;
    sl: string;
    tp: string;
    tabHistory: string;
    tabPropShield: string;
    totalRealizedPnl: string;
    winRate: string;
    totalTrades: string;
    dailyDrawdownLimit: string;
    maxDrawdownLimit: string;
    drawdownRemaining: string;
    propFirmStatus: string;
    closePrice: string;
    closeTime: string;
    openTime: string;
    duration: string;
    realized: string;
    safe: string;
    safeMargin: string;
    warning: string;
    danger: string;
    connected: string;
    liveReal: string;
    demo: string;
    noHistory: string;
    propShieldTitle: string;
    propShieldBadge: string;
    propShieldDesc: string;
    accountStatusSafe: string;
    accountStatusWarning: string;
    accountStatusDanger: string;
    mcpTitle: string;
    mcpNativeBadge: string;
    mcpDesc: string;
    mcpEnableToggle: string;
    mcpEndpointLabel: string;
    mcpEndpointHint: string;
    mcpApiKeyLabel: string;
    mcpApiKeyPlaceholder: string;
    mcpApiKeyHint: string;
    mcpSafetyNotice: string;
    mcpTestBtn: string;
    mcpTestingBtn: string;
    mcpSuccessMsg: string;
    mcpSuccessDetails: string;
    mcpErrorMsg: string;
    mcpErrorDetails: string;
    mcpConnectionError: string;
    guideTitle: string;
    guideSub: string;
    guideStep1Title: string;
    guideStep1Desc: string;
    guideStep1Btn: string;
    guideStep2Title: string;
    guideStep2Desc1: string;
    guideStep2Desc2: string;
    guideStep3Title: string;
    guideStep3Desc1: string;
    guideStep3Desc2: string;
    tgHeaderTitle: string;
    tgHeaderDesc: string;
    tgBotTokenLabel: string;
    tgBotTokenHint: string;
    tgChatIdLabel: string;
    tgChatIdsLabel: string;
    tgChatIdHint: string;
    tgAddChatId: string;
    tgRemoveChatId: string;
    tgEnableToggle: string;
    tgLangLabel: string;
    tgTestBtn: string;
    tgTestingBtn: string;
    tgPositionsBtn: string;
    tgPositionsLoading: string;
    tgDirectTradeBtn: string;
    tgDirectTradeLoading: string;
    tgSnapshotBtn: string;
    tgSnapshotLoading: string;
    tgSnapshotGrowthBtn: string;
    tgSnapshotGrowthLoading: string;
    tgTestSuccess: string;
    tgTestFail: string;
    tgPositionsSuccess: string;
    tgPositionsFail: string;
    tgDirectTradeSuccess: string;
    tgDirectTradeFail: string;
    tgSnapshotSuccess: string;
    tgSnapshotFail: string;
    tgGrowthSuccess: string;
    tgGrowthFail: string;
    tgSnapshotGrowthSuccess: string;
    tgSnapshotGrowthFail: string;
    tgChartSectionTitle: string;
    tgManualPushSectionTitle: string;
    tgManualPushSectionDesc: string;
    tgTestSectionTitle: string;
    tgTestSectionDesc: string;
    tgTestChartBtn: string;
    tgTestChartLoading: string;
    tgSendPositionChartsBtn: string;
    tgSendPositionChartsLoading: string;
    tgSendDemoPositionChartsBtn: string;
    tgChartSuccess: string;
    tgChartFail: string;
    tgShowPositionChart: string;
    tgSectionEvents: string;
    tgNotifyOpening: string;
    tgNotifyClosing: string;
    tgNotifySlMod: string;
    tgNotifyTpMod: string;
    tgMarginThreshold: string;
    tgSectionDisplay: string;
    tgShowEmoji: string;
    tgShowVolume: string;
    tgShowStopLoss: string;
    tgShowTakeProfit: string;
    tgShowTradeId: string;
    tgShowComment: string;
    tgShowAccountSummaryOnClose: string;
    tgShowTotalAccountPnl: string;
  };
  overview: {
    title: string;
    description: string;
    loading: string;
    watchlistTitle: string;
    watchlistDesc: string;
    marketBoardDesc: string;
    watchlistUnavailable: string;
    loadingWatchlist: string;
    sessionsTitle: string;
    sessionsDesc: string;
    loadingSession: string;
    calendarTitle: string;
    calendarUpcoming: string;
    calendarEmpty: string;
    highImpactCount: string;
    heroFocus: string;
    heroLoading: string;
    heroAnalyze: string;
    heroChat: string;
    heroAi: string;
    heroSpark: string;
    heroSessionQuiet: string;
    pulseTitle: string;
    pulseNow: string;
    remaining: string;
    sessionActive: string;
    sessionElapsed: string;
    sessionOff: string;
    nextHigh: string;
    moverUp: string;
    moverDown: string;
    moverUpHint: string;
    moverDownHint: string;
    calendarUnavailable: string;
    loadingCalendar: string;
    sessionLabel: string;
    biasBullish: string;
    biasBearish: string;
    biasConsolidating: string;
    livePrice: string;
    smaIndicator: string;
    low: string;
    high: string;
    rangePosition: string;
    smcStructure: string;
    heroChatAi: string;
    topMovers: string;
    commodities: string;
    forex: string;
    inMinutes: string;
    inHoursMinutes: string;
    inHours: string;
    currencyStrength: string;
    currencyStrengthDesc: string;
    strongest: string;
    weakest: string;
    marketTicker: string;
    allMarkets: string;
    gainers: string;
    losers: string;
    goldTradingWindow: string;
    overlapAlert: string;
  };
  kpi: {
    focusGold: string;
    session: string;
    highImpact: string;
    watchlist: string;
    noKillzone: string;
    next24h: string;
    focusFirst: string;
    sbNow: string;
  };
  watchlist: {
    title: string;
    description: string;
    editSymbols: string;
    saveWatchlist: string;
    loadFailed: string;
    prefsFailed: string;
    saveFailed: string;
    loading: string;
    colSymbol: string;
    colLast: string;
    colChg: string;
    colTrend: string;
    colSpark: string;
  };
  correlation: {
    title: string;
    description: string;
    symbolsTitle: string;
    symbolsDesc: string;
    selectPairs: string;
    failed: string;
    computing: string;
    matrixTitle: string;
    selectedCount: string;
    maxPairs: string;
    topPairs: string;
    legendStrongPos: string;
    legendWeak: string;
    legendStrongNeg: string;
    footnote: string;
    lookback: string;
    na: string;
    diagonal: string;
  };
  calendar: {
    title: string;
    description: string;
    next24h: string;
    today: string;
    tomorrow: string;
    highImpact: string;
    week: string;
    error: string;
    loading: string;
    actual: string;
    forecast: string;
    previous: string;
    eventsCount: string;
    panelTitle: string;
    ffWeek: string;
    highCount: string;
    colTime: string;
    colImpact: string;
    colCcy: string;
    colEvent: string;
    nextUp: string;
    nextHigh: string;
    noUpcoming: string;
    inScope: string;
    window: string;
    impactFilter: string;
    allImpact: string;
    highOnly: string;
    medPlus: string;
    impactLow: string;
    impactMed: string;
    impactHigh: string;
    currencyFilter: string;
    allCurrencies: string;
    majors: string;
    noEvents: string;
    noMatchFilter: string;
    footerNote: string;
    released: string;
    due: string;
    live: string;
    upcoming: string;
    past: string;
    inMins: string;
    inHours: string;
    agoMins: string;
    agoHours: string;
    now: string;
    moreEvents: string;
    source: string;
    sourceFx: string;
    sourceFfNoActual: string;
    sourceFfScrapling: string;
    sourceLabel: string;
    pending: string;
    surprise: string;
  };
  sessions: {
    title: string;
    description: string;
    error: string;
    loading: string;
    sessionsCard: string;
    sessionsCardDesc: string;
    killzonesCard: string;
    killzonesCardDesc: string;
    silverBulletCard: string;
    silverBulletDesc: string;
    sessionLabel: string;
    killzoneLabel: string;
    silverBulletLabel: string;
    nextOnMap: string;
    timelineSessions: string;
    timelineKillzones: string;
    dayMapTitle: string;
    dayMapDesc: string;
    footerNote: string;
    marketClosed: string;
  };
  watchlistExtra: {
    reset: string;
  };
  empty: {
    askInChat: string;
  };
  theme: {
    toLight: string;
    toDark: string;
  };
  chat: {
    newChat: string;
    showThreads: string;
    hideThreads: string;
    fromDesk: string;
    fromDeskHint: string;
    threads: string;
    welcome: string;
    tagline: string;
    suggestionXauMtf: string;
    suggestionSilverBullet: string;
    suggestionNews: string;
    suggestionCorr: string;
    searchPlaceholder: string;
    noChatsFound: string;
    noChatsYet: string;
    groupToday: string;
    groupYesterday: string;
    groupPrevious7Days: string;
    groupEarlier: string;
    groupRecent: string;
    archive: string;
    delete: string;
    created: string;
  };
  trend: {
    up: string;
    down: string;
    sideways: string;
  };
  bias: {
    bullish: string;
    bearish: string;
    neutral: string;
    mixed: string;
    aligned: string;
  };
  backtest: {
    title: string;
    description: string;
    saveSignal: string;
    savedSignal: string;
    winRate: string;
    totalTrades: string;
    winCount: string;
    lossCount: string;
    beCount: string;
    pendingCount: string;
    avgRR: string;
    confidenceAccuracy: string;
    highConfAccuracy: string;
    medConfAccuracy: string;
    lowConfAccuracy: string;
    filterSymbol: string;
    filterTF: string;
    filterSignal: string;
    filterStatus: string;
    filterSymbolLabel: string;
    filterTFLabel: string;
    filterSignalLabel: string;
    filterStatusLabel: string;
    searchPlaceholder: string;
    addManual: string;
    exportJSON: string;
    importJSON: string;
    clearAll: string;
    markWin: string;
    markLoss: string;
    markBE: string;
    markCanceled: string;
    statusPending: string;
    statusFilled: string;
    statusWin: string;
    statusLoss: string;
    statusBE: string;
    statusCanceled: string;
    emptyState: string;
    emptyStateHint: string;
    tabAll: string;
    tabAi: string;
    tabManual: string;
    autoTrack: string;
    autoTracking: string;
    autoSyncActive: string;
    autoSyncIdle: string;
    autoSyncTitleActive: string;
    autoSyncTitleIdle: string;
    demoAccount: string;
    balance: string;
    growth: string;
    entryMode: string;
    touchEntry: string;
    midpointEntry: string;
    marketEntry: string;
    lotSize: string;
    pnlAmount: string;
    resetDemo: string;
    profitTrackingTitle: string;
    orderTrackingTitle: string;
    profitFactor: string;
    totalProfit: string;
    avgWinLoss: string;
    largestWinLoss: string;
    manageOptions: string;
    entryDateTime: string;
  };
  canvasUI: {
    paletteTitle: string;
    paletteBlocks: string;
    paletteTemplates: string;
    nodeText: string;
    nodeSticky: string;
    nodeGroup: string;
    nodeImage: string;
    nodeDatabase: string;
    nodeSquare: string;
    nodeCircle: string;
    nodeDiamond: string;
    tplFlowchart: string;
    tplErd: string;
    tplMindmap: string;
    undo: string;
    redo: string;
    layoutTB: string;
    layoutLR: string;
    edgeType: string;
    snap: string;
    snapOn: string;
    snapOff: string;
    bg: string;
    fitView: string;
    delete: string;
    importJSON: string;
    exportJSON: string;
    contextAddNode: string;
    contextDuplicate: string;
    contextDelete: string;
    contextLayoutTB: string;
    contextLayoutLR: string;
    contextFitView: string;
    contextExport: string;
    nodeStickyPlaceholder: string;
    nodeTextPlaceholder: string;
    nodeGroupTitle: string;
    nodeImagePlaceholder: string;
    nodeImageSave: string;
    nodeDbTitle: string;
    nodeDbAddCol: string;
    edgeLabelDefault: string;
    edgeEditTooltip: string;
    edgeDeleteTooltip: string;
  };
};

const en: Messages = {
  nav: {
    secExecution: "Execution & Desk",
    secQuant: "Quant & Algo Lab",
    secIntelligence: "Intelligence & Risk",
    secAiHub: "AI Copilot & Research",
    secSpaces: "Dedicated Spaces",
    secMarket: "Market & Overview",
    secAnalytics: "Analytics",
    secTrading: "Analytics & Execution",
    secWorkspace: "Workspace & AI",
    terminal: "Trading Terminal",
    macro: "Macro & Intelligence",
    portfolio: "Portfolio & Quant",
    knowledge: "Knowledge Hub",
    workspace: "Research Workspace",
    blogSpace: "Research Blog",
    blog: "Research Blog",
    overview: "Overview",
    watchlist: "Watchlist",
    analyze: "SMC & Chart Lab",
    forecast: "Forecast",
    backtest: "Strategy Backtester",
    corr: "Correlation Matrix",
    calendar: "Macro Calendar",
    sessions: "Sessions & Killzones",
    zen: "Mindset & Focus",
    chat: "Quant AI Copilot",
    canvas: "Algo Flow Canvas",
    notebook: "Research Notebook",
    mirrorsEdge: "Mirror's Edge",
    academy: "Trading Academy",
    mt5: "MT5 Broker Bridge",
    desk: "Quant Desk",
    primary: "Primary navigation",
  },
  common: {
    refresh: "Refresh",
    askChat: "Ask Chat",
    askInChat: "Ask in Chat",
    chat: "Chat",
    loading: "Loading…",
    pair: "Pair",
    timeframe: "TF",
    edit: "Edit",
    done: "Done",
    save: "Save",
    saving: "Saving…",
    expandNav: "Expand navigation",
    collapseNav: "Collapse navigation",
    openMenu: "Open menu",
    navigation: "Navigation",
    educational: "Educational heuristics · not trading advice",
    fullList: "Full list",
    details: "Details",
    all: "All",
    none: "None",
    now: "now",
    quiet: "Quiet",
    error: "Error",
    unavailable: "Unavailable",
    focus: "focus",
    symbols: "Symbols",
    next: "next",
  },
  settings: {
    title: "Lab settings",
    description: "Display options and model. API keys stay server-side only.",
    ariaLabel: "Settings",
    model: "Model",
    thinking: "Thinking mode",
    thinkingHint:
      "On by default. DeepSeek V4 chain-of-thought with max effort (slower, deeper).",
    thinkingBadge: "thinking · max",
    appearance: "Appearance",
    appearanceHint: "Light or dark theme",
    language: "Language",
    languageHint: "Switch the entire desk interface language",
    dataSource: "Market data",
    dataSourceHint:
      "OHLC provider for desk charts, watchlist, SMC, and chat tools",
    dataSourceDuka: "Dukascopy",
    dataSourceDukaHint: "Interbank spot · bid/ask",
    dataSourceGate: "Gate",
    dataSourceGateHint: "CFD TradFi · 662 symbols · forex, metals, indices, commodities",
    dataSourceSaving: "Saving…",
    dataSourceSaved: "Saved",
    dataSourceError: "Could not save data source",
    phaseNote:
      "Forex Phase F: liquidity, premium/discount, multi-TF, Silver Bullet, correlation. Chat uses SQLite.",
    weatherNote:
      "Weather: Open-Meteo (no API key). Analysis is educational only.",
    lightMode: "Light",
    darkMode: "Dark",
  },
  analyze: {
    title: "Technical Analysis",
    description: "Multi-timeframe technical charts, SMC structure, and live indicators.",
    tabChart: "Chart",
    tabSmc: "SMC",
    tabSplit: "Split",
    layoutAria: "Analyze layout",
    loadingSeries: "Loading price series…",
    loadingSmc: "Loading SMC…",
    seriesUnavailable: "Price series unavailable",
    smcUnavailable: "SMC unavailable",
    smcTitle: "SMC / ICT",
    indicators: "Indicators",
    indLevels: "Levels",
    indOsc: "Osc",
    emaTitle: "EMA stack",
    emaBull: "Bullish stack",
    emaBear: "Bearish stack",
    emaMixed: "Mixed stack",
    emaInsufficient: "Insufficient data",
    priceAbove: "above",
    priceBelow: "below",
    rsiOverbought: "Overbought",
    rsiOversold: "Oversold",
    rsiNeutral: "Neutral",
    macdBullCross: "Bull cross",
    macdBearCross: "Bear cross",
    macdNoCross: "No cross",
    adxWeak: "Weak trend",
    adxModerate: "Emerging",
    adxStrong: "Strong trend",
    adxVeryStrong: "Very strong",
    adxBiasBull: "Bullish DI",
    adxBiasBear: "Bearish DI",
    adxBiasNeutral: "No DI bias",
    atrHint: "Volatility · true range",
    bbAbove: "Above upper",
    bbBelow: "Below lower",
    bbInside: "Inside bands",
    divTitle: "Divergence",
    divNone: "No divergence detected",
    divBullishReg: "Bullish Regular",
    divBearishReg: "Bearish Regular",
    divBullishHid: "Bullish Hidden",
    divBearishHid: "Bearish Hidden",
    biasTitle: "Bias & range",
    levelsTitle: "Pivot & S/R",
    structureTitle: "Structure map",
    modelBrief: "Model brief",
    aiTitle: "AI trade signal",
    aiDescription:
      "Multi-layer confluence · trader logic · educational only.",
    aiRun: "Generate signal",
    aiRerun: "Refresh signal",
    aiLoading: "Cross-checking layers…",
    aiLoadingHint: "Linking MTF · EMA · oscillators · SMC structure",
    aiIdleHint:
      "Run the desk: AI links trend, location, and timing layers into one educational buy / sell / wait call.",
    aiFailed: "AI interpretation failed",
    aiDisclaimer:
      "Educational heuristic only — not investment advice. Markets can reverse quickly; manage your own risk.",
    signalBuy: "LONG bias",
    signalSell: "SHORT bias",
    signalWait: "WAIT — no clean edge",
    signalBuyShort: "BUY",
    signalSellShort: "SELL",
    signalWaitShort: "WAIT",
    confidence: "Confidence",
    confidenceLow: "low",
    confidenceMedium: "medium",
    confidenceHigh: "high",
    reasons: "Why this call",
    risks: "Invalidation / risks",
    confluence: "Layer confluence",
    tradePlan: "Trade plan",
    planBias: "Bias",
    planEntry: "Entry zone",
    planInvalidation: "Invalidation",
    planTargets: "Targets",
    planManage: "Management",
    dataUsed: "Data used",
    dataMissing: "Not available",
    deskScore: "Desk Score",
    stanceBull: "Bull",
    stanceBear: "Bear",
    stanceNeutral: "Neutral",
    stanceMixed: "Mixed",
    watchLevels: "Watch levels",
    showDetails: "Show detailed indicator breakdown & factors",
    hideDetails: "Hide detailed breakdown",
    rawTech: "Show raw technical brief (advanced)",
    mtfHtf: "Higher timeframe",
    mtfLtf: "This timeframe",
    mtfConfluence: "Alignment",
    mtfHtfZone: "HTF price zone",
    mtfHtfStruct: "HTF last structure",
    mtfLtfStruct: "LTF last structure",
    obActive: "active",
    obBreaker: "broken",
    heroZone: "Zone",
    presetClean: "Clean",
    presetTrend: "Trend",
    presetWave: "Wave & MACD",
    presetLevels: "Key Levels",
    presetPa: "Price Action",
    presetSmc: "SMC",
    presetFull: "Full",
    indPa: "Price Action (Pinbar/Engulfing)",
    overlays: "Overlays",
    profileSaveAs: "Save",
    profileSave: "OK",
    profileUpdate: "Update",
    profileDelete: "Delete profile",
    profileName: "Profile name",
    profileEdited: "Edited",
    detailsTitle: "Deep dive",
    detailsDescription: "Open one section at a time — bias first.",
    tabBias: "Bias",
    tabLevels: "Levels",
    tabEma: "EMA",
    tabOsc: "Osc",
    tabStructure: "Structure",
  },
  snapshot: {
    last: "Last",
    chg: "Change",
    range: "Range",
    vol: "Vol σ",
    sma: "SMA",
    trend: "Trend",
    bars: "bars",
    cache: "cached",
  },
  smc: {
    zone: "Zone",
    pos: "pos",
    impulse: "impulse",
    structure: "Structure",
    fvg: "FVG",
    orderBlock: "Order block",
    liquidity: "Liquidity",
    nearS: "Near support",
    nearR: "Near resistance",
    emptyTitle: "No clear FVG / order block / structure",
    emptyBody:
      "No clear structure on this window. Try a longer lookback or a different swing length / timeframe.",
    rangeLow: "Range low",
    rangeHigh: "Range high",
    discount: "Discount",
    premium: "Premium",
    equilibrium: "EQ",
  },
  chart: {
    up: "Up",
    down: "Down",
  },
  forecast: {
    title: "Price Forecast",
    description:
      "Price trend projection based on regression models and historical accuracy.",
    direction: "Direction",
    accuracy: "Historical accuracy",
    accuracySamples: "windows",
    r: "R (correlation)",
    r2: "R² (fit)",
    projectedPrice: "Projected price",
    confidence: "Confidence",
    fitLength: "Fit length",
    autoLength: "Auto trend",
    forecastBars: "Forecast bars",
    forecastZone: "Forecast",
    up: "Up",
    down: "Down",
    flat: "Flat",
    high: "High",
    medium: "Medium",
    low: "Low",
    failed: "Forecast failed",
    disclaimer:
      "Statistical projection based on linear regression. Not financial advice.",
  },
  mt5Monitor: {
    title: "MT5 Account",
    description: "Live MT5 account monitoring, open positions, and Telegram alerts.",
    readOnlyBadge: "100% Read-Only Safe",
    mcpDirectBadge: "MT5 Native MCP Direct",
    disconnectedBadge: "MT5 MCP Disconnected",
    autoRefresh: "Auto refresh",
    refreshNow: "Refresh",
    off: "Off",
    tabPositions: "Open Positions",
    tabIntegrations: "MCP & Telegram Alerts",
    tabMcp: "MT5 Native MCP Server",
    tabTelegram: "Telegram Bot Alerts",
    tabGuide: "MQL5 EA Guide (Fallback)",
    balanceEquity: "Balance & Equity",
    initialBalance: "Initial balance",
    floatingPnl: "Floating P/L",
    vsBalance: "vs balance",
    freeMargin: "Free Margin",
    usedMargin: "Used Margin",
    marginLevel: "Margin Level",
    noPositions: "No open positions matching search.",
    openPositionsTitle: "Open Positions",
    totalLots: "Total Lot",
    searchPlaceholder: "Filter symbol, ticket...",
    totalPnl: "Total PnL",
    ticket: "Ticket",
    symbol: "Symbol",
    type: "Type",
    volume: "Volume",
    openPrice: "Open Price",
    currentPrice: "Current Price",
    sl: "SL",
    tp: "TP",
    tabHistory: "Trade History",
    tabPropShield: "Prop Shield & Risk",
    totalRealizedPnl: "Total Realized P/L",
    winRate: "Win Rate",
    totalTrades: "Closed Trades",
    dailyDrawdownLimit: "Daily Drawdown Limit",
    maxDrawdownLimit: "Max Overall Drawdown",
    drawdownRemaining: "Safety Buffer Remaining",
    propFirmStatus: "Prop Firm Health",
    closePrice: "Close Price",
    closeTime: "Close Time",
    openTime: "Open Time",
    duration: "Duration",
    realized: "Realized",
    safe: "Safe",
    safeMargin: "9999.0% (Safe)",
    warning: "Warning",
    danger: "Danger",
    connected: "MT5 MCP Direct Connected (Latency ~12ms)",
    liveReal: "LIVE REAL",
    demo: "DEMO",
    noHistory: "No trade history found.",
    propShieldTitle: "Prop Shield & Risk Safeguard",
    propShieldBadge: "100% Passive Read-Only",
    propShieldDesc: "Monitor drawdown limits to safeguard your prop firm account.",
    accountStatusSafe: "ACCOUNT SAFE",
    accountStatusWarning: "DRAWDOWN WARNING",
    accountStatusDanger: "BREACH DANGER",
    mcpTitle: "MT5 Native MCP Server Connection (Model Context Protocol)",
    mcpNativeBadge: "MT5 Native Direct",
    mcpDesc: "No MQL5 EA or WebRequest needed! Reads data directly from MT5 internal MCP port.",
    mcpEnableToggle: "Enable MT5 MCP Client:",
    mcpEndpointLabel: "Address / Endpoint URL",
    mcpEndpointHint: "MCP URL displayed in MT5 Options 👉 MCP tab.",
    mcpApiKeyLabel: "API Key",
    mcpApiKeyPlaceholder: "Paste API Key shown in MT5 MCP tab...",
    mcpApiKeyHint: "Copy the API Key code from MT5 Options 👉 MCP tab.",
    mcpSafetyNotice: "100% Safe — Direct local connection on your CachyOS machine",
    mcpTestBtn: "Test MT5 MCP Connection",
    mcpTestingBtn: "Testing Connection...",
    mcpSuccessMsg: "Successfully connected to MT5 MCP Server! ({server})",
    mcpSuccessDetails: "Account #{login} ({broker}) - Balance: ${balance}",
    mcpErrorMsg: "Failed to connect to MT5 MCP Server.",
    mcpErrorDetails: "Please ensure 'Enable internal server' is checked in MT5 Options -> MCP.",
    mcpConnectionError: "API Connection Error.",
    guideTitle: "CachyOS Setup Guide (Linux / Wine)",
    guideSub: "3 simple steps to sync balance & trades from MT5 Wine to Web App for free",
    guideStep1Title: "Download Free Read-Only EA File",
    guideStep1Desc: "MQL5 source code only reads account info, strictly no trade execution.",
    guideStep1Btn: "Download MT5_Monitor_ReadOnly.mq5",
    guideStep2Title: "Enable WebRequest in MT5 (Wine CachyOS)",
    guideStep2Desc1: "Open MT5 on Wine 👉 go to Tools → Options → Expert Advisors.",
    guideStep2Desc2: "Check 'Allow WebRequest for listed URL' and add URL:",
    guideStep3Title: "Copy EA to MQL5/Experts & Drop onto Chart",
    guideStep3Desc1: "In MT5, click File → Open Data Folder, copy file MT5_Prop_Monitor_ReadOnly.mq5 to MQL5/Experts/.",
    guideStep3Desc2: "Right-click Navigator 👉 Refresh 👉 Drag EA onto any chart. Balance & trades will sync immediately!",
    tgHeaderTitle: "Telegram Bot Alerts Configuration",
    tgHeaderDesc: "Instant notifications for trade execution, SL/TP modifications, and margin alerts via Telegram Bot.",
    tgBotTokenLabel: "Telegram Bot Token",
    tgBotTokenHint: "Created via @BotFather on Telegram.",
    tgChatIdLabel: "Chat ID / Channel ID",
    tgChatIdsLabel: "Telegram Chat & Channel IDs (Multi-Channel)",
    tgChatIdHint: "Personal Chat ID or Group/Channel ID (e.g. 987654321, -100xxxxxxxxxx, or @channel_name).",
    tgAddChatId: "Add Channel / Group Chat ID",
    tgRemoveChatId: "Remove",
    tgEnableToggle: "Enable Telegram Alerts:",
    tgLangLabel: "Notification Language:",
    tgTestBtn: "Test Message",
    tgTestingBtn: "Sending...",
    tgPositionsBtn: "Send Open Positions",
    tgPositionsLoading: "Sending...",
    tgDirectTradeBtn: "Push Direct Trade Alerts",
    tgDirectTradeLoading: "Pushing trades...",
    tgSnapshotBtn: "Send Full Snapshot",
    tgSnapshotLoading: "Sending...",
    tgSnapshotGrowthBtn: "Snapshot & Growth Chart",
    tgSnapshotGrowthLoading: "Sending snapshot & chart...",
    tgTestSuccess: "Test message sent successfully to Telegram!",
    tgTestFail: "Failed to send test message. Please check Bot Token & Chat ID.",
    tgPositionsSuccess: "Open positions summary sent to Telegram!",
    tgPositionsFail: "Failed to send open positions summary.",
    tgDirectTradeSuccess: "Direct trade alerts pushed to Telegram successfully!",
    tgDirectTradeFail: "Failed to push direct trade alerts.",
    tgSnapshotSuccess: "Full account snapshot sent to Telegram!",
    tgSnapshotFail: "Failed to send account snapshot.",
    tgGrowthSuccess: "Account growth chart sent to Telegram!",
    tgGrowthFail: "Failed to send account growth chart.",
    tgSnapshotGrowthSuccess: "Account snapshot & growth report sent to Telegram!",
    tgSnapshotGrowthFail: "Failed to send account snapshot & growth report.",
    tgChartSectionTitle: "Position Chart Image",
    tgManualPushSectionTitle: "Manual Position Dispatch (MT5 MCP)",
    tgManualPushSectionDesc: "Manually push active MT5 open positions with candlestick chart images to Telegram channels.",
    tgTestSectionTitle: "Test Mode & Demo Alerts",
    tgTestSectionDesc: "Send sample alerts and demo position charts to verify your Telegram setup.",
    tgTestChartBtn: "Test Chart Image (Demo)",
    tgTestChartLoading: "Rendering chart...",
    tgSendPositionChartsBtn: "Push Real Positions (MT5 MCP)",
    tgSendPositionChartsLoading: "Rendering real positions...",
    tgSendDemoPositionChartsBtn: "Demo Push Positions",
    tgChartSuccess: "Position chart image sent to Telegram!",
    tgChartFail: "Failed to send position chart image.",
    tgShowPositionChart: "Send chart image with trade entry (TP/SL drawn)",
    tgSectionEvents: "Event Notification Toggles",
    tgNotifyOpening: "Notify on trade opening",
    tgNotifyClosing: "Notify on trade closing",
    tgNotifySlMod: "Notify on Stop Loss changes",
    tgNotifyTpMod: "Notify on Take Profit changes",
    tgMarginThreshold: "Margin Warning Threshold (%)",
    tgSectionDisplay: "Message Display Settings",
    tgShowEmoji: "Show icons & emojis",
    tgShowVolume: "Show trade volume (Lot)",
    tgShowStopLoss: "Show Stop Loss (SL)",
    tgShowTakeProfit: "Show Take Profit (TP)",
    tgShowTradeId: "Show Ticket ID (#id)",
    tgShowComment: "Show trade comment",
    tgShowAccountSummaryOnClose: "Show Account Summary on Close",
    tgShowTotalAccountPnl: "Show Total Account P/L",
  },
  overview: {
    title: "Market Hub",
    description:
      "Realtime market overview, active sessions, and economic events.",
    loading: "Loading desk snapshot…",
    watchlistTitle: "Market board",
    watchlistDesc: "H1 · focus pair",
    marketBoardDesc: "Tap a pair to open Analyze · sorted by move",
    watchlistUnavailable: "Watchlist unavailable",
    loadingWatchlist: "Loading watchlist…",
    sessionsTitle: "Sessions",
    sessionsDesc: "UTC · Silver Bullet",
    loadingSession: "Loading session clock…",
    calendarTitle: "Economic Calendar",
    calendarUpcoming: "Upcoming events",
    calendarEmpty: "No upcoming events",
    highImpactCount: "{n} High Impact",
    calendarUnavailable: "Calendar unavailable",
    loadingCalendar: "Loading calendar…",
    heroFocus: "Focus pair",
    heroLoading: "Analyzing market data…",
    heroAnalyze: "Analyze",
    heroChat: "Chat",
    heroAi: "AI",
    heroSpark: "Sparkline",
    heroSessionQuiet: "No active session window",
    pulseTitle: "24h map · UTC",
    pulseNow: "Now",
    remaining: "left",
    sessionActive: "Active now",
    sessionElapsed: "of session done",
    sessionOff: "closed",
    nextHigh: "Next high impact",
    moverUp: "Strongest up",
    moverDown: "Weakest",
    moverUpHint: "Best H1 move on board",
    moverDownHint: "Softest H1 move on board",
    sessionLabel: "Session",
    biasBullish: "Bullish Bias",
    biasBearish: "Bearish Bias",
    biasConsolidating: "Consolidating",
    livePrice: "Live Price",
    smaIndicator: "SMA20 Indicator",
    low: "Low",
    high: "High",
    rangePosition: "{n}% Range Pos",
    smcStructure: "SMC Structure",
    heroChatAi: "Ask AI Assistant",
    topMovers: "Top Movers",
    commodities: "Metals & Oil",
    forex: "Forex",
    inMinutes: "In {n}m",
    inHoursMinutes: "In {h}h {m}m",
    inHours: "In {h}h",
    currencyStrength: "Currency strength matrix",
    currencyStrengthDesc: "Relative performance across major global currencies",
    strongest: "Strongest",
    weakest: "Weakest",
    marketTicker: "Live ticker",
    allMarkets: "All assets",
    gainers: "Top gainers",
    losers: "Top losers",
    goldTradingWindow: "Golden overlap window",
    overlapAlert: "High liquidity session overlap active",
  },
  kpi: {
    focusGold: "Focus · Gold",
    session: "Session",
    highImpact: "High impact",
    watchlist: "Watchlist",
    noKillzone: "No killzone",
    next24h: "Next 24h",
    focusFirst: "first",
    sbNow: "SB · now",
  },
  watchlist: {
    title: "Market Watchlist",
    description: "Track live price action for major forex pairs and commodities.",
    editSymbols: "Edit symbols",
    saveWatchlist: "Save watchlist",
    loadFailed: "Could not load watchlist",
    prefsFailed: "Could not load preferences",
    saveFailed: "Save failed",
    loading: "Loading watchlist…",
    colSymbol: "Symbol",
    colLast: "Last",
    colChg: "Change",
    colTrend: "Trend",
    colSpark: "Spark",
  },
  correlation: {
    title: "Correlation",
    description: "Pearson log-return matrix · Time-aligned analysis.",
    symbolsTitle: "Basket",
    symbolsDesc: "Pick 2–6 pairs",
    selectPairs: "Select pairs above to compute correlation.",
    failed: "Correlation failed",
    computing: "Computing correlation…",
    matrixTitle: "Matrix",
    selectedCount: "{n} selected",
    maxPairs: "Max 6",
    topPairs: "Strongest pairs",
    legendStrongPos: "Strong +",
    legendWeak: "Weak / none",
    legendStrongNeg: "Strong −",
    footnote:
      "Pearson on log-returns (timestamp-aligned) · n/a ≠ r=0 · not causal.",
    lookback: "30d lookback",
    na: "n/a",
    diagonal: "self",
  },
  calendar: {
    title: "Economic Calendar",
    description:
      "Key macroeconomic releases and financial events.",
    next24h: "Next 24h",
    today: "Today",
    tomorrow: "Tomorrow",
    highImpact: "High",
    week: "Week",
    error: "Calendar error",
    loading: "Loading calendar…",
    actual: "Actual",
    forecast: "Forecast",
    previous: "Previous",
    eventsCount: "{n} events · {h} high",
    panelTitle: "Economic calendar",
    ffWeek: "Forex Factory week",
    highCount: "{n} high",
    colTime: "Time",
    colImpact: "Impact",
    colCcy: "Ccy",
    colEvent: "Event",
    nextUp: "Next up",
    nextHigh: "Next high",
    noUpcoming: "No upcoming events in this scope",
    inScope: "In scope",
    window: "Window",
    impactFilter: "Impact",
    allImpact: "All",
    highOnly: "High",
    medPlus: "Med+",
    impactLow: "Low",
    impactMed: "Med",
    impactHigh: "High",
    currencyFilter: "Currency",
    allCurrencies: "All",
    majors: "Majors",
    noEvents: "No events in this scope.",
    noMatchFilter: "No events match the current filters.",
    footerNote: "Dual UTC & UTC+7 · Forex Factory (Scrapling) & FXEmpire",
    released: "Released",
    due: "Due",
    live: "Live",
    upcoming: "Upcoming",
    past: "Past",
    inMins: "in {n}m",
    inHours: "in {h}h {m}m",
    agoMins: "{n}m ago",
    agoHours: "{h}h {m}m ago",
    now: "now",
    moreEvents: "+{n} more",
    source: "Calendar",
    sourceFx: "FXEmpire API · Realtime Actual",
    sourceFfNoActual: "Forex Factory Feed · Forecast only",
    sourceFfScrapling: "Forex Factory Direct · Realtime Actual",
    sourceLabel: "Source",
    pending: "pending",
    surprise: "vs F",
  },
  sessions: {
    title: "Trading Sessions & Killzones",
    description:
      "Global trading session hours and key ICT liquidity windows.",
    error: "Session error",
    loading: "Loading sessions…",
    sessionsCard: "Sessions",
    sessionsCardDesc: "Fixed UTC · dual labels",
    killzonesCard: "Killzones",
    killzonesCardDesc: "ICT · America/New_York",
    silverBulletCard: "Silver Bullet",
    silverBulletDesc: "America/New_York · DST-aware",
    sessionLabel: "Session",
    killzoneLabel: "Killzone",
    silverBulletLabel: "Silver Bullet · ET",
    nextOnMap: "Next windows on map",
    timelineSessions: "Sessions",
    timelineKillzones: "Killzones",
    dayMapTitle: "UTC day map",
    dayMapDesc: "White needle = now · hour axis UTC + UTC+7 below",
    footerNote:
      "FX sessions UTC · ICT killzones America/New_York (AIO) · Silver Bullet NY · Display also shows UTC+7",
    marketClosed: "Market closed",
  },
  watchlistExtra: {
    reset: "Reset",
  },
  empty: {
    askInChat: "Ask in Chat",
  },
  theme: {
    toLight: "Switch to light",
    toDark: "Switch to dark",
  },
  chat: {
    newChat: "New chat",
    showThreads: "Show chats",
    hideThreads: "Hide chats",
    fromDesk: "From desk",
    fromDeskHint: "Use the “From desk” suggestion below, or paste into the composer.",
    threads: "Chats",
    welcome: "How can I help you today?",
    tagline: "Forex ICT/SMC · calendar · sessions · Gate TradFi",
    suggestionXauMtf: "Analyze SMC XAUUSD",
    suggestionSilverBullet: "Check Silver Bullet M5",
    suggestionNews: "USD High-Impact News",
    suggestionCorr: "Gold & Majors Correlation",
    searchPlaceholder: "Search chats...",
    noChatsFound: "No chats found",
    noChatsYet: "No conversations yet",
    groupToday: "Today",
    groupYesterday: "Yesterday",
    groupPrevious7Days: "Previous 7 days",
    groupEarlier: "Earlier",
    groupRecent: "Recent chats",
    archive: "Archive",
    delete: "Delete",
    created: "Created",
  },
  trend: {
    up: "up",
    down: "down",
    sideways: "sideways",
  },
  bias: {
    bullish: "bullish",
    bearish: "bearish",
    neutral: "neutral",
    mixed: "mixed",
    aligned: "aligned",
  },
  backtest: {
    title: "Backtest & Trade Journal",
    description: "Trade journal, AI signal verification, and performance analytics.",
    saveSignal: "Save to Backtest",
    savedSignal: "Saved in Backtest",
    winRate: "Win Rate",
    totalTrades: "Total Trades",
    winCount: "Wins",
    lossCount: "Losses",
    beCount: "Breakevens",
    pendingCount: "Pending",
    avgRR: "Avg R:R",
    confidenceAccuracy: "Accuracy by Confidence",
    highConfAccuracy: "High Confidence",
    medConfAccuracy: "Medium Confidence",
    lowConfAccuracy: "Low Confidence",
    filterSymbol: "All Symbols",
    filterTF: "All Timeframes",
    filterSignal: "All Signals",
    filterStatus: "All Statuses",
    filterSymbolLabel: "Symbol",
    filterTFLabel: "Timeframe",
    filterSignalLabel: "Signal",
    filterStatusLabel: "Status",
    searchPlaceholder: "Search symbol, headline, notes...",
    addManual: "Add Manual Trade",
    exportJSON: "Export JSON",
    importJSON: "Import JSON",
    clearAll: "Clear History",
    markWin: "Win",
    markLoss: "Loss",
    markBE: "Breakeven",
    markCanceled: "Cancel",
    statusPending: "Pending",
    statusFilled: "Filled / Active",
    statusWin: "Win",
    statusLoss: "Loss",
    statusBE: "Breakeven",
    statusCanceled: "Canceled",
    emptyState: "No backtest trades recorded yet",
    emptyStateHint: "Run an AI trade signal on the Analyze page and click 'Save to Backtest', or add a manual trade.",
    tabAll: "All Trades",
    tabAi: "AI Signals",
    tabManual: "Manual Trades",
    autoTrack: "Auto-Track Gate",
    autoTracking: "Scanning Gate bars…",
    autoSyncActive: "Auto-Sync (3m · {count} active orders)",
    autoSyncIdle: "Auto-Sync: Idle (All closed)",
    autoSyncTitleActive: "Auto-syncing active orders every 3 minutes",
    autoSyncTitleIdle: "No pending or filled orders. Auto-sync is paused.",
    demoAccount: "$10K Demo Portfolio",
    balance: "Balance",
    growth: "Growth",
    entryMode: "Entry Execution Mode",
    touchEntry: "Touch Zone (Limit)",
    midpointEntry: "Midpoint Zone (Limit)",
    marketEntry: "Market (Signal Price)",
    lotSize: "Lot Size",
    pnlAmount: "PnL ($)",
    resetDemo: "Reset $10K Demo",
    profitTrackingTitle: "Profit & PnL Performance",
    orderTrackingTitle: "Order Status & Execution",
    profitFactor: "Profit Factor",
    totalProfit: "Total Win / Loss",
    avgWinLoss: "Avg Win / Loss",
    largestWinLoss: "Largest Win / Loss",
    manageOptions: "More Options",
    entryDateTime: "Entry Date & Time",
  },
  canvasUI: {
    paletteTitle: "Canvas Palette",
    paletteBlocks: "Canvas Node Blocks",
    paletteTemplates: "Preset Templates",
    nodeText: "Text Block",
    nodeSticky: "Sticky Note",
    nodeGroup: "Group Container",
    nodeImage: "Image Card",
    nodeDatabase: "Database Table (ERD)",
    nodeSquare: "Square Shape",
    nodeCircle: "Circle Shape",
    nodeDiamond: "Diamond Shape",
    tplFlowchart: "Flowchart Process",
    tplErd: "Database ERD Map",
    tplMindmap: "Mindmap Ideas",
    undo: "Undo",
    redo: "Redo",
    layoutTB: "Layout Vertical",
    layoutLR: "Layout Horizontal",
    edgeType: "Edge:",
    snap: "Snap:",
    snapOn: "On",
    snapOff: "Off",
    bg: "Bg:",
    fitView: "Fit View",
    delete: "Delete",
    importJSON: "Import JSON",
    exportJSON: "Export JSON",
    contextAddNode: "Add Node Block",
    contextDuplicate: "Duplicate Node",
    contextDelete: "Delete Node",
    contextLayoutTB: "Auto Layout Vertical",
    contextLayoutLR: "Auto Layout Horizontal",
    contextFitView: "Fit View Screen",
    contextExport: "Export JSON File",
    nodeStickyPlaceholder: "Sticky note...",
    nodeTextPlaceholder: "Double click to edit text...",
    nodeGroupTitle: "Group Container",
    nodeImagePlaceholder: "Enter Image URL",
    nodeImageSave: "Save Image",
    nodeDbTitle: "Database Table",
    nodeDbAddCol: "Add Column",
    edgeLabelDefault: "Connect",
    edgeEditTooltip: "Double click to edit label",
    edgeDeleteTooltip: "Delete Connection",
  },
};

const vi: Messages = {
  nav: {
    secExecution: "Bàn Giao Dịch & Khớp Lệnh",
    secQuant: "Lab Định Lượng & Algo",
    secIntelligence: "Vĩ Mô & Rủi Ro",
    secAiHub: "Trợ Lý AI & Tri Thức",
    secSpaces: "Không gian Chuyên biệt",
    secMarket: "Thị trường & Tổng quan",
    secAnalytics: "Phân tích",
    secTrading: "Phân tích & Thực thi",
    secWorkspace: "AI & Ghi chép",
    terminal: "Bàn Giao Dịch (Terminal)",
    macro: "Vĩ Mô & Phiên (Macro)",
    portfolio: "Tài Khoản & Lab (Portfolio)",
    knowledge: "Thư Viện Tri Thức",
    workspace: "Ghi Chép & Canvas",
    blogSpace: "Báo Cáo Nghiên Cứu",
    blog: "Báo Cáo Nghiên Cứu",
    overview: "Tổng Quan Terminal",
    watchlist: "Bảng Giá & Danh Mục",
    analyze: "Phân Tích SMC & Chart",
    forecast: "Dự Báo Kịch Bản",
    backtest: "Kiểm Thử Chiến Lược",
    corr: "Ma Trận Tương Quan",
    calendar: "Lịch Kinh Tế Vĩ Mô",
    sessions: "Phiên & ICT Killzones",
    zen: "Tâm Lý & Tập Trung",
    chat: "Trợ Lý AI Quant",
    canvas: "Sơ Đồ Chiến Lược Algo",
    notebook: "Sổ Tay Nghiên Cứu",
    mirrorsEdge: "Mirror's Edge",
    academy: "Học Viện Quant",
    mt5: "Cầu Nối MT5 Broker",
    desk: "Bàn Giao Dịch Quant",
    primary: "Điều hướng chính",
  },
  common: {
    refresh: "Làm mới",
    askChat: "Hỏi trợ lý",
    askInChat: "Hỏi trong trò chuyện",
    chat: "Trò chuyện",
    loading: "Đang tải…",
    pair: "Cặp",
    timeframe: "Khung",
    edit: "Sửa",
    done: "Xong",
    save: "Lưu",
    saving: "Đang lưu…",
    expandNav: "Mở rộng menu",
    collapseNav: "Thu gọn menu",
    openMenu: "Mở menu",
    navigation: "Điều hướng",
    educational: "Mang tính tham khảo và học tập · không phải lời khuyên đầu tư",
    fullList: "Xem đủ",
    details: "Chi tiết",
    all: "Tất cả",
    none: "Không",
    now: "đang diễn ra",
    quiet: "Yên lặng",
    error: "Lỗi",
    unavailable: "Không khả dụng",
    focus: "ưu tiên",
    symbols: "Cặp tiền",
    next: "tiếp",
  },
  settings: {
    title: "Cài đặt lab",
    description:
      "Tùy chọn hiển thị và model. API key chỉ lưu phía máy chủ.",
    ariaLabel: "Cài đặt",
    model: "Model",
    thinking: "Chế độ suy luận",
    thinkingHint:
      "Bật mặc định. Chain-of-thought DeepSeek V4 với effort max (chậm hơn, kỹ hơn).",
    thinkingBadge: "suy luận · max",
    appearance: "Giao diện",
    appearanceHint: "Sáng hoặc tối",
    language: "Ngôn ngữ",
    languageHint: "Chuyển toàn bộ giao diện desk sang ngôn ngữ đã chọn",
    dataSource: "Nguồn dữ liệu",
    dataSourceHint:
      "Nguồn OHLC cho chart desk, watchlist, SMC và chat tools",
    dataSourceDuka: "Dukascopy",
    dataSourceDukaHint: "Spot interbank · bid/ask",
    dataSourceGate: "Gate",
    dataSourceGateHint: "CFD TradFi · 662 symbols · forex, kim loại, index, hàng hóa",
    dataSourceSaving: "Đang lưu…",
    dataSourceSaved: "Đã lưu",
    dataSourceError: "Không lưu được nguồn dữ liệu",
    phaseNote:
      "Forex Phase F: thanh khoản, premium/discount, đa khung, Silver Bullet, tương quan. Chat dùng SQLite.",
    weatherNote:
      "Thời tiết: Open-Meteo (không cần API key). Phân tích mang tính giáo dục.",
    lightMode: "Sáng",
    darkMode: "Tối",
  },
  analyze: {
    title: "Phân tích kỹ thuật",
    description: "Biểu đồ kỹ thuật đa khung thời gian, cấu trúc SMC và chỉ báo thời gian thực.",
    tabChart: "Biểu đồ",
    tabSmc: "SMC",
    tabSplit: "Song song",
    layoutAria: "Bố cục phân tích",
    loadingSeries: "Đang tải chuỗi giá…",
    loadingSmc: "Đang tải SMC…",
    seriesUnavailable: "Không lấy được chuỗi giá",
    smcUnavailable: "Không lấy được SMC",
    smcTitle: "SMC / ICT",
    indicators: "Chỉ báo",
    indLevels: "Mức",
    indOsc: "Dao động",
    emaTitle: "Stack EMA",
    emaBull: "Stack tăng",
    emaBear: "Stack giảm",
    emaMixed: "Stack lẫn",
    emaInsufficient: "Thiếu dữ liệu",
    priceAbove: "trên",
    priceBelow: "dưới",
    rsiOverbought: "Quá mua",
    rsiOversold: "Quá bán",
    rsiNeutral: "Trung tính",
    macdBullCross: "Cắt tăng",
    macdBearCross: "Cắt giảm",
    macdNoCross: "Chưa cắt",
    adxWeak: "Xu hướng yếu",
    adxModerate: "Đang hình thành",
    adxStrong: "Xu hướng mạnh",
    adxVeryStrong: "Rất mạnh",
    adxBiasBull: "DI tăng",
    adxBiasBear: "DI giảm",
    adxBiasNeutral: "DI trung tính",
    atrHint: "Biến động · true range",
    bbAbove: "Trên band trên",
    bbBelow: "Dưới band dưới",
    bbInside: "Trong dải BB",
    divTitle: "Phân kỳ",
    divNone: "Không phát hiện phân kỳ",
    divBullishReg: "Phân kỳ Tăng Thường",
    divBearishReg: "Phân kỳ Giảm Thường",
    divBullishHid: "Phân kỳ Tăng Ẩn",
    divBearishHid: "Phân kỳ Giảm Ẩn",
    biasTitle: "Bias & range",
    levelsTitle: "Pivot & S/R",
    structureTitle: "Bản đồ cấu trúc",
    modelBrief: "Tóm tắt model",
    aiTitle: "Tín hiệu giao dịch AI",
    aiDescription:
      "Confluence đa lớp · logic trader · chỉ mang tính giáo dục.",
    aiRun: "Tạo tín hiệu",
    aiRerun: "Làm mới tín hiệu",
    aiLoading: "Đang đối chiếu các lớp…",
    aiLoadingHint: "Liên hệ MTF · EMA · dao động · cấu trúc SMC",
    aiIdleHint:
      "Chạy desk: AI liên kết xu hướng, vị thế giá và timing thành một lệnh mua / bán / chờ mang tính giáo dục.",
    aiFailed: "Không tạo được phân tích AI",
    aiDisclaimer:
      "Chỉ mang tính tham khảo và học tập — không phải lời khuyên đầu tư. Thị trường có thể đảo chiều nhanh; tự quản trị rủi ro.",
    signalBuy: "Thiên LONG",
    signalSell: "Thiên SHORT",
    signalWait: "CHỜ — chưa rõ edge",
    signalBuyShort: "MUA",
    signalSellShort: "BÁN",
    signalWaitShort: "CHỜ",
    confidence: "Độ tin cậy",
    confidenceLow: "thấp",
    confidenceMedium: "trung bình",
    confidenceHigh: "cao",
    reasons: "Vì sao gọi vậy",
    risks: "Hủy kịch bản / rủi ro",
    confluence: "Confluence các lớp",
    tradePlan: "Kế hoạch giao dịch",
    planBias: "Bias",
    planEntry: "Vùng vào",
    planInvalidation: "Hủy lệnh",
    planTargets: "Mục tiêu",
    planManage: "Quản trị",
    dataUsed: "Dữ liệu dùng",
    dataMissing: "Thiếu",
    deskScore: "Desk Score",
    stanceBull: "Tăng",
    stanceBear: "Giảm",
    stanceNeutral: "Trung tính",
    stanceMixed: "Lẫn",
    watchLevels: "Mức theo dõi",
    showDetails: "Xem chi tiết 15 lớp chỉ báo hợp lưu & phân tích sâu",
    hideDetails: "Thu gọn chi tiết chỉ báo",
    rawTech: "Hiện tóm tắt kỹ thuật thô (nâng cao)",
    mtfHtf: "Khung lớn hơn",
    mtfLtf: "Khung hiện tại",
    mtfConfluence: "Đồng pha",
    mtfHtfZone: "Vùng giá khung lớn",
    mtfHtfStruct: "Cấu trúc gần nhất (khung lớn)",
    mtfLtfStruct: "Cấu trúc gần nhất (khung này)",
    obActive: "còn hiệu lực",
    obBreaker: "đã phá",
    heroZone: "Vùng",
    presetClean: "Sạch",
    presetTrend: "Xu hướng",
    presetWave: "Sóng & MACD",
    presetLevels: "Mốc giá",
    presetPa: "Price Action",
    presetSmc: "SMC",
    presetFull: "Full",
    indPa: "Price Action (Nến & Mô hình)",
    overlays: "Lớp phủ",
    profileSaveAs: "Lưu",
    profileSave: "OK",
    profileUpdate: "Cập nhật",
    profileDelete: "Xóa profile",
    profileName: "Tên profile",
    profileEdited: "Đã sửa",
    detailsTitle: "Chi tiết",
    detailsDescription: "Mở từng mục — ưu tiên bias trước.",
    tabBias: "Bias",
    tabLevels: "Mức",
    tabEma: "EMA",
    tabOsc: "Osc",
    tabStructure: "Cấu trúc",
  },
  snapshot: {
    last: "Giá",
    chg: "Biến động",
    range: "Biên độ",
    vol: "Vol σ",
    sma: "SMA",
    trend: "Xu hướng",
    bars: "nến",
    cache: "bộ nhớ đệm",
  },
  smc: {
    zone: "Vùng",
    pos: "vị trí",
    impulse: "impulse",
    structure: "Cấu trúc",
    fvg: "FVG",
    orderBlock: "Order block",
    liquidity: "Thanh khoản",
    nearS: "Gần hỗ trợ",
    nearR: "Gần kháng cự",
    emptyTitle: "Chưa thấy FVG / order block / cấu trúc rõ",
    emptyBody:
      "Không phát hiện cấu trúc rõ trên cửa sổ này. Thử tăng lookback hoặc đổi swing length / khung thời gian.",
    rangeLow: "Đáy range",
    rangeHigh: "Đỉnh range",
    discount: "Discount",
    premium: "Premium",
    equilibrium: "EQ",
  },
  chart: {
    up: "Tăng",
    down: "Giảm",
  },
  forecast: {
    title: "Dự phóng xu hướng",
    description:
      "Dự phóng xu hướng giá theo mô hình hồi quy và độ chuẩn xác lịch sử.",
    direction: "Hướng dự báo",
    accuracy: "Độ chính xác lịch sử",
    accuracySamples: "cửa sổ",
    r: "R (tương quan)",
    r2: "R² (độ khớp)",
    projectedPrice: "Giá dự báo",
    confidence: "Mức tin cậy",
    fitLength: "Độ dài hồi quy",
    autoLength: "Tự tìm trend",
    forecastBars: "Số nến dự báo",
    forecastZone: "Dự báo",
    up: "Tăng",
    down: "Giảm",
    flat: "Đi ngang",
    high: "Cao",
    medium: "Trung bình",
    low: "Thấp",
    failed: "Dự phóng thất bại",
    disclaimer:
      "Dự báo thống kê theo mô hình hồi quy. Không phải tư vấn tài chính.",
  },
  mt5Monitor: {
    title: "Tài khoản MT5",
    description: "Giám sát số dư tài khoản MT5, vị thế mở và cảnh báo Telegram thời gian thực.",
    readOnlyBadge: "100% Read-Only Safe",
    mcpDirectBadge: "Kết Nối MT5 Native MCP",
    disconnectedBadge: "Mất Kết Nối MT5 MCP",
    autoRefresh: "Tự động làm mới",
    refreshNow: "Làm mới",
    off: "Tắt",
    tabPositions: "Vị Thế Đang Mở",
    tabIntegrations: "Cấu Hình MCP & Telegram",
    tabMcp: "Kết Nối MT5 Native MCP Server",
    tabTelegram: "Cấu Hình Telegram Alerts",
    tabGuide: "Hướng Dẫn EA MQL5 (Dự phòng)",
    balanceEquity: "Số Dư & Tài Sản (Equity)",
    initialBalance: "Số dư gốc (Balance)",
    floatingPnl: "Lợi Nhuận Tạm Tính (P/L)",
    vsBalance: "so với số dư",
    freeMargin: "Ký Quỹ Trống (Free Margin)",
    usedMargin: "Đã ký quỹ (Margin)",
    marginLevel: "Mức Ký Quỹ (Margin Level)",
    noPositions: "Không có vị thế nào khớp với tìm kiếm.",
    openPositionsTitle: "Vị Thế Đang Mở (Open Positions)",
    totalLots: "Tổng Lot",
    searchPlaceholder: "Lọc cặp tiền, Ticket...",
    totalPnl: "Tổng PnL",
    ticket: "Ticket",
    symbol: "Symbol",
    type: "Loại",
    volume: "Khối Lượng",
    openPrice: "Giá Vào",
    currentPrice: "Giá Hiện Tại",
    sl: "SL",
    tp: "TP",
    tabHistory: "Lịch Sử Lệnh Đóng",
    tabPropShield: "Bảo Vệ Tài Khoản Quỹ",
    totalRealizedPnl: "Tổng P/L Đã Chốt",
    winRate: "Tỷ Lệ Thắng",
    totalTrades: "Tổng Lệnh Đã Đóng",
    dailyDrawdownLimit: "Hạn Mức Sụt Giảm Ngày (Daily DD)",
    maxDrawdownLimit: "Hạn Mức Sụt Giảm Tối Đa (Max DD)",
    drawdownRemaining: "Hạn Mức An Toàn Còn Lại",
    propFirmStatus: "Trạng Thái Sức Khỏe Quỹ",
    closePrice: "Giá Đóng",
    closeTime: "Thời Gian Đóng",
    openTime: "Thời Gian Mở",
    duration: "Thời Gian Giữ",
    realized: "Đã chốt",
    safe: "An Toàn",
    safeMargin: "9999.0% (An Toàn)",
    warning: "Cảnh Báo",
    danger: "Nguy Hiểm",
    connected: "Đã kết nối MT5 MCP Direct (Độ trễ ~12ms)",
    liveReal: "TÀI KHOẢN THẬT",
    demo: "DEMO",
    noHistory: "Không có lịch sử lệnh nào.",
    propShieldTitle: "Bảo Vệ Tài Khoản Quỹ (Prop Shield)",
    propShieldBadge: "100% Đọc Thụ Động An Toàn",
    propShieldDesc: "Theo dõi hạn mức sụt giảm tài khoản (Drawdown Safeguard) để bảo vệ tài khoản quỹ của bạn.",
    accountStatusSafe: "TÀI KHOẢN AN TOÀN",
    accountStatusWarning: "CẢNH BÁO SỤT GIẢM (WARNING)",
    accountStatusDanger: "NGUY HIỂM BREACH PHẠM QUY",
    mcpTitle: "Kết Nối Qua MT5 Native MCP Server (Model Context Protocol)",
    mcpNativeBadge: "Chính Hãng MT5 Native",
    mcpDesc: "Không cần cài EA MQL5, không cần WebRequest! Đọc trực tiếp dữ liệu từ cổng MCP nội bộ của MT5.",
    mcpEnableToggle: "Bật MT5 MCP Client:",
    mcpEndpointLabel: "Địa chỉ / Endpoint URL",
    mcpEndpointHint: "Đường dẫn MCP hiển thị trong tab Options 👉 MCP của MT5.",
    mcpApiKeyLabel: "Mã API Key",
    mcpApiKeyPlaceholder: "Dán API Key hiển thị ở tab MCP...",
    mcpApiKeyHint: "Sao chép mã API Key trong tab Options 👉 MCP của MT5 dán vào đây.",
    mcpSafetyNotice: "An toàn 100% — Kết nối trực tiếp trên máy CachyOS của bạn",
    mcpTestBtn: "Kiểm Tra Kết Nối MT5 MCP",
    mcpTestingBtn: "Đang thử kết nối...",
    mcpSuccessMsg: "Kết nối thành công với MT5 MCP Server! ({server})",
    mcpSuccessDetails: "Tài khoản #{login} ({broker}) - Số dư: ${balance}",
    mcpErrorMsg: "Không thể kết nối đến MT5 MCP Server.",
    mcpErrorDetails: "Hãy đảm bảo bạn đã tích chọn 'Enable internal server' trong phần Options -> MCP của MT5.",
    mcpConnectionError: "Lỗi kết nối API.",
    guideTitle: "Hướng Dẫn Thiết Lập CachyOS (Linux / Wine)",
    guideSub: "3 bước đơn giản để đồng bộ số dư & lệnh từ MT5 Wine về Web App không tốn phí",
    guideStep1Title: "Tải file EA Read-Only Miễn Phí",
    guideStep1Desc: "Mã nguồn MQL5 chỉ đọc thông tin tài khoản, tuyệt đối không can thiệp lệnh.",
    guideStep1Btn: "Tải MT5_Monitor_ReadOnly.mq5",
    guideStep2Title: "Bật tính năng WebRequest trên MT5 (Wine CachyOS)",
    guideStep2Desc1: "Mở MT5 trên Wine 👉 vào Tools → Options → Expert Advisors.",
    guideStep2Desc2: "Tích chọn 'Allow WebRequest for listed URL' và thêm đường dẫn:",
    guideStep3Title: "Copy EA vào thư mục MQL5/Experts & Thả vào Chart",
    guideStep3Desc1: "Trong MT5, bấm File → Open Data Folder, copy file MT5_Prop_Monitor_ReadOnly.mq5 vào MQL5/Experts/.",
    guideStep3Desc2: "Nhấp chuột phải vào Navigator 👉 Refresh 👉 Kéo EA thả vào 1 biểu đồ bất kỳ. Số dư và lệnh sẽ tự động đồng bộ ngay lập tức!",
    tgHeaderTitle: "Cấu Hình Telegram Bot Alerts",
    tgHeaderDesc: "Nhận thông báo tức thì khi mở/đóng lệnh, dời SL/TP và cảnh báo Margin Level qua Telegram Bot.",
    tgBotTokenLabel: "Telegram Bot Token",
    tgBotTokenHint: "Tạo bot qua @BotFather trên Telegram.",
    tgChatIdLabel: "Chat ID / Channel ID",
    tgChatIdsLabel: "Danh sách Chat ID & Channel ID (Bắn nhiều kênh)",
    tgChatIdHint: "ID Chat cá nhân hoặc ID Group/Channel (VD: 987654321, -100xxxxxxxxxx, hoặc @ten_channel).",
    tgAddChatId: "Thêm Chat ID / Channel ID",
    tgRemoveChatId: "Xóa",
    tgEnableToggle: "Bật Telegram Alerts:",
    tgLangLabel: "Ngôn ngữ tin nhắn:",
    tgTestBtn: "Gửi Tin Nhắn Thử Nghiệm",
    tgTestingBtn: "Đang gửi...",
    tgPositionsBtn: "Báo Cáo Vị Thế Đang Mở",
    tgPositionsLoading: "Đang gửi...",
    tgDirectTradeBtn: "Đẩy Lệnh Trực Tiếp (Direct Alerts)",
    tgDirectTradeLoading: "Đang đẩy lệnh...",
    tgSnapshotBtn: "Gửi Báo Cáo Nhanh (Snapshot)",
    tgSnapshotLoading: "Đang gửi...",
    tgSnapshotGrowthBtn: "Snapshot & Chart Tăng Trưởng",
    tgSnapshotGrowthLoading: "Đang gửi báo cáo & chart...",
    tgTestSuccess: "Đã gửi tin nhắn thử nghiệm thành công tới Telegram!",
    tgTestFail: "Gửi tin nhắn thất bại. Vui lòng kiểm tra Bot Token & Chat ID.",
    tgPositionsSuccess: "Đã gửi báo cáo vị thế đang mở tới Telegram!",
    tgPositionsFail: "Gửi báo cáo vị thế thất bại.",
    tgDirectTradeSuccess: "Đã đẩy trực tiếp các vị thế đang mở tới Telegram!",
    tgDirectTradeFail: "Gửi thông báo vị thế thất bại.",
    tgSnapshotSuccess: "Đã gửi báo cáo nhanh tài khoản tới Telegram!",
    tgSnapshotFail: "Gửi báo cáo nhanh thất bại.",
    tgGrowthSuccess: "Đã gửi biểu đồ đường tăng trưởng tài khoản tới Telegram!",
    tgGrowthFail: "Gửi biểu đồ đường tăng trưởng thất bại.",
    tgSnapshotGrowthSuccess: "Đã gửi báo cáo toàn diện & biểu đồ tăng trưởng tới Telegram!",
    tgSnapshotGrowthFail: "Gửi báo cáo toàn diện & biểu đồ tăng trưởng thất bại.",
    tgChartSectionTitle: "Ảnh Chart Vị Thế",
    tgManualPushSectionTitle: "Đẩy Vị Thế Thủ Công (MT5 MCP)",
    tgManualPushSectionDesc: "Chủ động gửi ảnh biểu đồ nến kèm mức ENTRY, TP, SL cho toàn bộ vị thế thực tế đang mở trên MT5 sang Telegram.",
    tgTestSectionTitle: "Chế Độ Thử Nghiệm & Test Alerts",
    tgTestSectionDesc: "Thử nghiệm gửi các loại tin nhắn mẫu và biểu đồ nến demo để kiểm tra hiển thị trước khi chạy thực tế.",
    tgTestChartBtn: "Test Ảnh Chart (Demo)",
    tgTestChartLoading: "Đang vẽ chart...",
    tgSendPositionChartsBtn: "Bắn Vị Thế Thật (MT5 MCP)",
    tgSendPositionChartsLoading: "Đang vẽ vị thế thật...",
    tgSendDemoPositionChartsBtn: "Demo Bắn Vị Thế",
    tgChartSuccess: "Đã gửi ảnh chart vị thế tới Telegram!",
    tgChartFail: "Gửi ảnh chart vị thế thất bại.",
    tgShowPositionChart: "Gửi kèm ảnh chart khi vào lệnh (vẽ TP/SL)",
    tgSectionEvents: "Tùy Chọn Thông Báo Sự Kiện",
    tgNotifyOpening: "Thông báo khi mở vị thế mới",
    tgNotifyClosing: "Thông báo khi đóng vị thế",
    tgNotifySlMod: "Thông báo khi dời Stop Loss (SL)",
    tgNotifyTpMod: "Thông báo khi dời Take Profit (TP)",
    tgMarginThreshold: "Ngưỡng Cảnh Báo Margin Level (%)",
    tgSectionDisplay: "Cấu Hình Hiển Thị Tin Nhắn",
    tgShowEmoji: "Hiển thị icon & emoji",
    tgShowVolume: "Hiển thị khối lượng lệnh (Lot)",
    tgShowStopLoss: "Hiển thị giá Stop Loss (SL)",
    tgShowTakeProfit: "Hiển thị giá Take Profit (TP)",
    tgShowTradeId: "Hiển thị Ticket ID (#id)",
    tgShowComment: "Hiển thị Ghi chú (Comment)",
    tgShowAccountSummaryOnClose: "Hiển thị Thông tin tài khoản khi đóng lệnh",
    tgShowTotalAccountPnl: "Hiển thị Tổng P/L tài khoản khi đóng lệnh",
  },
  overview: {
    title: "Trung tâm thị trường",
    description: "Tổng quan thị trường, phiên giao dịch và lịch kinh tế thời gian thực.",
    loading: "Đang tải snapshot desk…",
    watchlistTitle: "Bảng thị trường",
    watchlistDesc: "H1 · cặp ưu tiên",
    marketBoardDesc: "Chạm cặp để mở Analyze · xếp theo biến động",
    watchlistUnavailable: "Không tải được danh mục",
    loadingWatchlist: "Đang tải danh mục…",
    sessionsTitle: "Phiên",
    sessionsDesc: "UTC · Silver Bullet",
    loadingSession: "Đang tải đồng hồ phiên…",
    calendarTitle: "Lịch kinh tế",
    calendarUpcoming: "Sắp tới",
    calendarEmpty: "Không có sự kiện trong cửa sổ này.",
    highImpactCount: "{n} tin high impact",
    calendarUnavailable: "Không tải được lịch",
    loadingCalendar: "Đang tải lịch…",
    heroFocus: "Cặp ưu tiên",
    heroLoading: "Đang chờ snapshot thị trường…",
    heroAnalyze: "Mở biểu đồ",
    heroChat: "Hỏi chat",
    heroAi: "Tín hiệu AI",
    heroSpark: "Đường giá gần đây",
    heroSessionQuiet: "Không có phiên đang mở",
    pulseTitle: "Bản đồ 24h · UTC",
    pulseNow: "Hiện tại",
    remaining: "còn lại",
    sessionActive: "Đang mở",
    sessionElapsed: "phiên đã trôi",
    sessionOff: "đóng",
    nextHigh: "Tin high impact kế tiếp",
    moverUp: "Tăng mạnh nhất",
    moverDown: "Yếu nhất",
    moverUpHint: "Biến động H1 tốt nhất trên board",
    moverDownHint: "Biến động H1 yếu nhất trên board",
    sessionLabel: "Phiên",
    biasBullish: "Xu Hướng Tăng",
    biasBearish: "Áp Lực Giảm",
    biasConsolidating: "Đi Ngang",
    livePrice: "Giá Hiện Tại",
    smaIndicator: "Chỉ Báo SMA20",
    low: "Thấp nhất",
    high: "Cao nhất",
    rangePosition: "Vị Trí {n}% Trong Khung",
    smcStructure: "Cấu Trúc SMC",
    heroChatAi: "Hỏi Trợ Lý AI",
    topMovers: "Biến động mạnh",
    commodities: "Vàng & Dầu",
    forex: "Forex",
    inMinutes: "Sau {n}m",
    inHoursMinutes: "Sau {h}h {m}m",
    inHours: "Sau {h}h",
    currencyStrength: "Ma trận sức mạnh tiền tệ",
    currencyStrengthDesc: "Sức mạnh tương quan giữa các đồng tiền chính & Kim loại",
    strongest: "Mạnh nhất",
    weakest: "Yếu nhất",
    marketTicker: "Dải băng giá trực tiếp",
    allMarkets: "Tất cả tài sản",
    gainers: "Tăng nhiều nhất",
    losers: "Giảm nhiều nhất",
    goldTradingWindow: "Cửa sổ giao dịch vàng",
    overlapAlert: "Giao thoa thanh khoản London - New York đang mở",
  },
  kpi: {
    focusGold: "Focus · Vàng",
    session: "Phiên",
    highImpact: "Tin high impact",
    watchlist: "Danh mục",
    noKillzone: "Không có killzone",
    next24h: "24 giờ tới",
    focusFirst: "ưu tiên",
    sbNow: "SB · đang diễn ra",
  },
  watchlist: {
    title: "Danh mục theo dõi",
    description: "Theo dõi biến động giá các cặp tiền tệ và hàng hóa chính.",
    editSymbols: "Sửa cặp tiền",
    saveWatchlist: "Lưu danh mục",
    loadFailed: "Không tải được danh mục",
    prefsFailed: "Không tải được tùy chọn",
    saveFailed: "Lưu thất bại",
    loading: "Đang tải danh mục…",
    colSymbol: "Cặp",
    colLast: "Giá",
    colChg: "Biến động",
    colTrend: "Xu hướng",
    colSpark: "Spark",
  },
  correlation: {
    title: "Tương quan",
    description: "Ma trận tương quan Pearson · Căn mốc thời gian",
    symbolsTitle: "Rổ cặp",
    symbolsDesc: "Chọn 2–6 cặp",
    selectPairs: "Chọn cặp ở trên để tính tương quan.",
    failed: "Tính tương quan thất bại",
    computing: "Đang tính tương quan…",
    matrixTitle: "Ma trận",
    selectedCount: "Đã chọn {n}",
    maxPairs: "Tối đa 6",
    topPairs: "Cặp mạnh nhất",
    legendStrongPos: "Tương quan +",
    legendWeak: "Yếu / không",
    legendStrongNeg: "Tương quan −",
    footnote:
      "Pearson trên log-return (căn timestamp) · n/a ≠ r=0 · không suy ra nhân quả.",
    lookback: "lookback 30 ngày",
    na: "n/a",
    diagonal: "tự",
  },
  calendar: {
    title: "Lịch kinh tế",
    description:
      "Lịch tin tức kinh tế và sự kiện tài chính quan trọng trong ngày.",
    next24h: "24h tới",
    today: "Hôm nay",
    tomorrow: "Ngày mai",
    highImpact: "High",
    week: "Tuần",
    error: "Lỗi lịch",
    loading: "Đang tải lịch…",
    actual: "Thực tế",
    forecast: "Dự báo",
    previous: "Trước đó",
    eventsCount: "{n} sự kiện · {h} high",
    panelTitle: "Lịch kinh tế",
    ffWeek: "Tuần Forex Factory",
    highCount: "{n} high",
    colTime: "Thời gian",
    colImpact: "Mức",
    colCcy: "Tiền tệ",
    colEvent: "Sự kiện",
    nextUp: "Sắp tới",
    nextHigh: "High tiếp theo",
    noUpcoming: "Không còn sự kiện trong phạm vi này",
    inScope: "Trong phạm vi",
    window: "Khung",
    impactFilter: "Mức độ",
    allImpact: "Tất cả",
    highOnly: "High",
    medPlus: "Med+",
    impactLow: "Low",
    impactMed: "Med",
    impactHigh: "High",
    currencyFilter: "Tiền tệ",
    allCurrencies: "Tất cả",
    majors: "Majors",
    noEvents: "Không có sự kiện trong phạm vi này.",
    noMatchFilter: "Không có sự kiện khớp bộ lọc hiện tại.",
    footerNote: "Giờ UTC & UTC+7 · Forex Factory (Scrapling) & FXEmpire",
    released: "Đã ra",
    due: "Sắp ra",
    live: "Đang ra",
    upcoming: "Sắp tới",
    past: "Đã qua",
    inMins: "còn {n}p",
    inHours: "còn {h}g {m}p",
    agoMins: "{n}p trước",
    agoHours: "{h}g {m}p trước",
    now: "hiện tại",
    moreEvents: "+{n} nữa",
    source: "Lịch",
    sourceFx: "FXEmpire API · Actual realtime",
    sourceFfNoActual: "Forex Factory Feed · Chỉ Forecast",
    sourceFfScrapling: "Forex Factory Trực tiếp · Actual realtime",
    sourceLabel: "Nguồn",
    pending: "chờ",
    surprise: "vs F",
  },
  sessions: {
    title: "Phiên giao dịch & Killzones",
    description:
      "Khung giờ mở cửa các phiên giao dịch thế giới và vùng thanh khoản ICT.",
    error: "Lỗi phiên",
    loading: "Đang tải phiên…",
    sessionsCard: "Phiên",
    sessionsCardDesc: "UTC cố định · nhãn kép",
    killzonesCard: "Killzone",
    killzonesCardDesc: "ICT · America/New_York",
    silverBulletCard: "Silver Bullet",
    silverBulletDesc: "America/New_York · có DST",
    sessionLabel: "Phiên",
    killzoneLabel: "Killzone",
    silverBulletLabel: "Silver Bullet · ET",
    nextOnMap: "Cửa sổ tiếp theo trên bản đồ",
    timelineSessions: "Phiên",
    timelineKillzones: "Killzone",
    dayMapTitle: "Bản đồ ngày UTC",
    dayMapDesc: "Kim trắng = hiện tại · trục giờ UTC + UTC+7 bên dưới",
    footerNote:
      "Phiên FX theo UTC · Killzone ICT theo America/New_York (AIO) · Silver Bullet NY · Hiển thị kèm UTC+7",
    marketClosed: "Thị trường đóng cửa",
  },
  watchlistExtra: {
    reset: "Đặt lại",
  },
  empty: {
    askInChat: "Hỏi trong trò chuyện",
  },
  theme: {
    toLight: "Chuyển sang sáng",
    toDark: "Chuyển sang tối",
  },
  chat: {
    newChat: "Cuộc trò chuyện mới",
    showThreads: "Hiện danh sách chat",
    hideThreads: "Ẩn danh sách chat",
    fromDesk: "Từ desk",
    fromDeskHint:
      "Dùng gợi ý “Từ desk” bên dưới, hoặc dán vào ô soạn thảo.",
    threads: "Danh sách chat",
    welcome: "Hôm nay bạn cần phân tích gì?",
    tagline: "Forex ICT/SMC · lịch kinh tế · phiên giao dịch · Gate TradFi",
    suggestionXauMtf: "Phân tích SMC XAUUSD",
    suggestionSilverBullet: "Kiểm tra Silver Bullet M5",
    suggestionNews: "Tin High Impact USD",
    suggestionCorr: "Tương quan Vàng & Majors",
    searchPlaceholder: "Tìm kiếm cuộc trò chuyện...",
    noChatsFound: "Không tìm thấy cuộc trò chuyện nào",
    noChatsYet: "Chưa có cuộc trò chuyện nào",
    groupToday: "Hôm nay",
    groupYesterday: "Hôm qua",
    groupPrevious7Days: "7 ngày trước",
    groupEarlier: "Trước đó",
    groupRecent: "Gần đây",
    archive: "Lưu trữ",
    delete: "Xóa",
    created: "Đã tạo",
  },
  trend: {
    up: "tăng",
    down: "giảm",
    sideways: "đi ngang",
  },
  bias: {
    bullish: "tăng",
    bearish: "giảm",
    neutral: "trung lập",
    mixed: "hỗn hợp",
    aligned: "đồng pha",
  },
  backtest: {
    title: "Backtest & Nhật ký Trade",
    description: "Nhật ký giao dịch, kiểm chứng tín hiệu AI và thống kê hiệu suất lệnh.",
    saveSignal: "Lưu vào Backtest",
    savedSignal: "Đã lưu Backtest",
    winRate: "Tỷ lệ thắng",
    totalTrades: "Tổng số lệnh",
    winCount: "Lệnh Thắng",
    lossCount: "Lệnh Thua",
    beCount: "Hòa (BE)",
    pendingCount: "Đang chờ",
    avgRR: "R:R Trung bình",
    confidenceAccuracy: "Độ chính xác theo Độ tin cậy",
    highConfAccuracy: "Tin cậy Cao (High)",
    medConfAccuracy: "Tin cậy Vừa (Medium)",
    lowConfAccuracy: "Tin cậy Thấp (Low)",
    filterSymbol: "Tất cả Cặp tiền",
    filterTF: "Tất cả Khung thời gian",
    filterSignal: "Tất cả Tín hiệu",
    filterStatus: "Tất cả Trạng thái",
    filterSymbolLabel: "Cặp tiền",
    filterTFLabel: "Khung thời gian",
    filterSignalLabel: "Tín hiệu",
    filterStatusLabel: "Trạng thái",
    searchPlaceholder: "Tìm theo cặp tiền, tiêu đề, ghi chú...",
    addManual: "Thêm lệnh thủ công",
    exportJSON: "Xuất JSON",
    importJSON: "Nhập JSON",
    clearAll: "Xóa lịch sử",
    markWin: "Thắng (Win)",
    markLoss: "Thua (Loss)",
    markBE: "Hòa (BE)",
    markCanceled: "Hủy lệnh",
    statusPending: "Chờ khớp",
    statusFilled: "Đã khớp lệnh",
    statusWin: "Thắng (Win)",
    statusLoss: "Thua",
    statusBE: "Hòa",
    statusCanceled: "Đã hủy",
    emptyState: "Chưa có dữ liệu backtest",
    emptyStateHint: "Tạo tín hiệu AI ở trang Phân tích và nhấn 'Lưu vào Backtest', hoặc bấm 'Thêm lệnh thủ công' để bắt đầu.",
    tabAll: "Tất cả Lệnh",
    tabAi: "Tín hiệu AI",
    tabManual: "Thủ công",
    autoTrack: "Auto-Track Gate",
    autoTracking: "Đang quét nến Gate…",
    autoSyncActive: "Tự động đồng bộ (3 phút · {count} lệnh đang chạy/chờ)",
    autoSyncIdle: "Tự động đồng bộ: Tạm dừng (đã hit TP/SL)",
    autoSyncTitleActive: "Tự động đồng bộ mỗi 3 phút",
    autoSyncTitleIdle: "Không có lệnh pending/filled. Đã dừng đồng bộ để tối ưu hiệu năng.",
    demoAccount: "Tài khoản Demo $10,000",
    balance: "Số dư",
    growth: "Tăng trưởng",
    entryMode: "Chế độ khớp Entry",
    touchEntry: "Chạm biên vùng (Limit)",
    midpointEntry: "Điểm giữa vùng (Mid Limit)",
    marketEntry: "Khớp ngay theo Giá tín hiệu",
    lotSize: "Khối lượng (Lot)",
    pnlAmount: "Lợi nhuận ($ USD)",
    resetDemo: "Reset Demo $10k",
    profitTrackingTitle: "Theo Dõi Lợi Nhuận ($)",
    orderTrackingTitle: "Theo Dõi Trạng Thái Lệnh",
    profitFactor: "Hệ Số Lợi Nhuận (PF)",
    totalProfit: "Tổng Thắng / Thua ($)",
    avgWinLoss: "Thắng / Thua Trung Bình",
    largestWinLoss: "Thắng / Thua Lớn Nhất",
    manageOptions: "Tùy Chọn Khác",
    entryDateTime: "Thời gian vào lệnh",
  },
  canvasUI: {
    paletteTitle: "Canvas Palette",
    paletteBlocks: "Khối Node Canvas",
    paletteTemplates: "Sơ đồ mẫu (Templates)",
    nodeText: "Văn bản (Text)",
    nodeSticky: "Sticky Ghi Chú",
    nodeGroup: "Nhóm Container",
    nodeImage: "Hình ảnh (Image)",
    nodeDatabase: "Bảng dữ liệu (ERD)",
    nodeSquare: "Hình vuông",
    nodeCircle: "Hình tròn",
    nodeDiamond: "Hình thoi",
    tplFlowchart: "Flowchart Quy Trình",
    tplErd: "Sơ đồ ERD Database",
    tplMindmap: "Mindmap Ý Tưởng",
    undo: "Hoàn tác",
    redo: "Làm lại",
    layoutTB: "Layout Dọc",
    layoutLR: "Layout Ngang",
    edgeType: "Dây:",
    snap: "Snap:",
    snapOn: "Bật",
    snapOff: "Tắt",
    bg: "Nền:",
    fitView: "Vừa màn",
    delete: "Xóa",
    importJSON: "Nhập JSON",
    exportJSON: "Xuất JSON",
    contextAddNode: "Thêm Node",
    contextDuplicate: "Nhân bản (Duplicate)",
    contextDelete: "Xóa Node",
    contextLayoutTB: "Sắp xếp Dọc (Auto Layout)",
    contextLayoutLR: "Sắp xếp Ngang (Auto Layout)",
    contextFitView: "Vừa màn hình (Fit View)",
    contextExport: "Xuất file JSON",
    nodeStickyPlaceholder: "Ghi chú sticky...",
    nodeTextPlaceholder: "Nhấp đôi để nhập văn bản...",
    nodeGroupTitle: "Nhóm Container",
    nodeImagePlaceholder: "Nhập URL hình ảnh",
    nodeImageSave: "Lưu Ảnh",
    nodeDbTitle: "Bảng dữ liệu",
    nodeDbAddCol: "Thêm cột mới",
    edgeLabelDefault: "Nối",
    edgeEditTooltip: "Nhấp đôi để chỉnh sửa nhãn",
    edgeDeleteTooltip: "Xóa đường nối",
  },
};

export const MESSAGES: Record<Locale, Messages> = { en, vi };

/** Localize common bias / confluence tokens from SMC payloads. */
export function localizeBias(raw: string, bias: Messages["bias"]): string {
  const s = raw.toLowerCase().trim();
  // Prefer full confluence tokens before bare bull/bear matches
  if (s.includes("aligned") && s.includes("bull")) {
    return `${bias.aligned} · ${bias.bullish}`;
  }
  if (s.includes("aligned") && s.includes("bear")) {
    return `${bias.aligned} · ${bias.bearish}`;
  }
  if (s.includes("mix") || s.includes("conflict")) return bias.mixed;
  if (s.includes("bull")) return bias.bullish;
  if (s.includes("bear")) return bias.bearish;
  if (s.includes("aligned")) return bias.aligned;
  if (s.includes("neutral")) return bias.neutral;
  // Never surface pipe dumps / key=value machine briefs in UI
  if (s.includes("=") || s.includes("|")) return bias.neutral;
  return raw;
}

/** Tiny `{n}` / `{h}` style interpolator for message templates. */
export function fill(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    vars[key] != null ? String(vars[key]) : `{${key}}`,
  );
}

export function localizeError(
  rawError: string | null | undefined,
  locale: Locale,
): string {
  if (!rawError) return "";
  const msg = rawError.toString();
  const lower = msg.toLowerCase();

  if (
    lower.includes("429") ||
    lower.includes("rate limit") ||
    lower.includes("giới hạn")
  ) {
    return locale === "vi"
      ? "Máy chủ Gate đang giới hạn số lượng yêu cầu (Status 429). Vui lòng thử lại sau vài giây."
      : "Gate server rate limit reached (Status 429). Please try again in a few seconds.";
  }

  if (
    lower.includes("correlation") ||
    lower.includes("tương quan") ||
    lower.includes("≥2 series") ||
    lower.includes(">=2 series") ||
    lower.includes("2 series") ||
    lower.includes("2 symbols")
  ) {
    return locale === "vi"
      ? "Cần ≥2 series với ≥5 nến timestamp chung để tính tương quan (align theo thời gian)."
      : "Need ≥2 series with ≥5 common timestamp bars to compute correlation (time-aligned).";
  }

  if (
    lower.includes("no market data") ||
    lower.includes("không có dữ liệu") ||
    lower.includes("empty series")
  ) {
    return locale === "vi"
      ? "Không có dữ liệu thị trường cho khoảng thời gian đã chọn."
      : "No market data available for the selected timeframe and date range.";
  }

  if (
    lower.includes("không đủ dữ liệu") ||
    lower.includes("không có đủ dữ liệu") ||
    lower.includes("insufficient") ||
    lower.includes("not enough data")
  ) {
    return locale === "vi"
      ? "Không đủ dữ liệu nến để phân tích hoặc dự báo trên khung thời gian đã chọn."
      : "Insufficient candlestick data for analysis or forecasting on the selected timeframe.";
  }

  if (
    lower.includes("unsupported pair") ||
    lower.includes("cặp không hỗ trợ") ||
    lower.includes("invalid symbol")
  ) {
    return locale === "vi"
      ? "Cặp tiền hoặc tài sản không được hỗ trợ."
      : "Unsupported currency pair or instrument.";
  }

  if (
    lower.includes("invalid fromdate") ||
    lower.includes("fromdate không hợp lệ") ||
    lower.includes("invalid date")
  ) {
    return locale === "vi"
      ? "Khoảng thời gian bắt đầu không hợp lệ (Dùng YYYY-MM-DD)."
      : "Invalid start date format (Use YYYY-MM-DD).";
  }

  if (
    lower.includes("calendar") ||
    lower.includes("lịch kinh tế") ||
    lower.includes("forex factory") ||
    lower.includes("fxempire")
  ) {
    return locale === "vi"
      ? "Dữ liệu lịch kinh tế tạm thời không khả dụng. Vui lòng thử lại sau."
      : "Economic calendar data is currently unavailable. Please try again later.";
  }

  if (
    lower.includes("session") ||
    lower.includes("phiên giao dịch")
  ) {
    return locale === "vi"
      ? "Dữ liệu phiên giao dịch tạm thời không khả dụng."
      : "Market session data is currently unavailable.";
  }

  if (
    lower.includes("failed to fetch") ||
    lower.includes("network down") ||
    lower.includes("network error") ||
    lower.includes("econnrefused") ||
    lower.includes("không thể kết nối") ||
    lower.includes("lỗi kết nối") ||
    lower.includes("không thể tải")
  ) {
    return locale === "vi"
      ? "Không thể tải dữ liệu thị trường. Vui lòng kiểm tra kết nối mạng và thử lại."
      : "Unable to load market data. Please check your network connection and try again.";
  }

  return msg;
}
