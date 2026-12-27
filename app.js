(function () {
  const songs = Array.isArray(window.FLYLIST_SONGS) ? window.FLYLIST_SONGS : [];
  const categories = ["보카로", "버츄얼 아티스트", "애니메이션", "J-POP"];
  // Never prune stored favorites against a missing or invalid catalog.
  const validCatalog = songs.length && songs.every(song =>
    typeof song?.number === "string" && /^\d+$/.test(song.number)
    && [song.titleKo, song.artist].every(value => typeof value === "string" && value.trim())
    && categories.includes(song.category));
  const songsByNumber = new Map(validCatalog ? songs.map(song => [song.number, song]) : []);
  if (!validCatalog || songsByNumber.size !== songs.length) {
    const message = document.createElement("main");
    message.className = "empty-state";
    message.setAttribute("role", "alert");
    message.textContent = "곡 목록을 불러오지 못했어요. 즐겨찾기는 그대로 보관돼요.";
    const retry = document.createElement("button");
    retry.className = "empty-action";
    retry.textContent = "다시 시도";
    retry.addEventListener("click", () => location.reload());
    message.append(retry);
    document.body.replaceChildren(message);
    return;
  }
  const categoryLabels = ["전체", "업데이트", "아티스트별", ...categories, "즐겨찾기"];
  const favoriteCategoryLabels = ["전체", ...categories];
  const sortOptions = {
    artist: [["count-desc", "곡 많은 순"], ["count-asc", "곡 적은 순"], ["group-name", "이름순"]],
    update: [["newest", "최신순"], ["artist", "가수순"], ["title", "제목순"]],
    flat: [["artist", "가수순"], ["title", "제목순"]]
  };
  const sortValues = Object.values(sortOptions).flat().map(([value]) => value);
  const favoriteKeys = {
    favorites: "flylist:favorites",
    artistFavorites: "flylist:favorite-artists",
    favoriteExclusions: "flylist:favorite-exclusions",
    folderItems: "flylist:folder-items"
  };
  const unreadableFavoriteKeys = new Set();
  const pendingFavoriteWrites = new Map();
  const savedBrowseState = loadBrowseState();
  const state = {
    query: normalize(typeof savedBrowseState.query === "string" ? savedBrowseState.query : ""),
    favoriteQuery: normalize(typeof savedBrowseState.favoriteQuery === "string" ? savedBrowseState.favoriteQuery : ""),
    category: categoryLabels.includes(savedBrowseState.category)
      && savedBrowseState.category !== "즐겨찾기" ? savedBrowseState.category : "전체",
    favoriteCategory: favoriteCategoryLabels.includes(savedBrowseState.favoriteCategory)
      ? savedBrowseState.favoriteCategory : "전체",
    sort: sortValues.includes(savedBrowseState.sort) ? savedBrowseState.sort : "artist",
    viewMode: loadViewMode(),
    favoriteMode: loadFavoriteMode(),
    view: location.hash === "#favorites" ? "favorites" : "main",
    ...loadFavorites(),
    expandedGroups: new Set(
      Array.isArray(savedBrowseState.expandedGroups)
        ? savedBrowseState.expandedGroups.slice(-16).filter(id => typeof id === "string")
        : []
    ),
    activeIndexEntries: [],
    scrollPositions: savedBrowseState.scrollPositions
      && typeof savedBrowseState.scrollPositions === "object"
      ? savedBrowseState.scrollPositions
      : {},
    recentSearches: loadRecentSearches()
  };

  const els = {
    mainApp: document.querySelector("#mainApp"),
    mainView: document.querySelector("#mainView"),
    favoritesView: document.querySelector("#favoritesView"),
    searchForm: document.querySelector(".search"),
    searchInput: document.querySelector("#searchInput"),
    clearSearch: document.querySelector("#clearSearch"),
    searchSuggestions: document.querySelector("#searchSuggestions"),
    searchSuggestionList: document.querySelector("#searchSuggestionList"),
    clearRecentSearches: document.querySelector("#clearRecentSearches"),
    stats: document.querySelector("#stats"),
    categoryTabs: document.querySelector("#categoryTabs"),
    sortSelect: document.querySelector("#sortSelect"),
    resultSummary: document.querySelector("#resultSummary"),
    songList: document.querySelector("#songList"),
    emptyState: document.querySelector("#emptyState"),
    updateSummary: document.querySelector("#updateSummary"),
    mainIndexButton: document.querySelector("#mainView [data-open-index]"),
    favoritesBack: document.querySelector("#favoritesBack"),
    favoriteCategoryTabs: document.querySelector("#favoriteCategoryTabs"),
    favoriteResultSummary: document.querySelector("#favoriteResultSummary"),
    favoriteSearchForm: document.querySelector("#favoriteSearchForm"),
    favoriteSearchInput: document.querySelector("#favoriteSearchInput"),
    clearFavoriteSearch: document.querySelector("#clearFavoriteSearch"),
    favoriteModeControl: document.querySelector("#favoriteModeControl"),
    favoriteManage: document.querySelector(".favorite-manage"),
    favoriteSongList: document.querySelector("#favoriteSongList"),
    favoriteEmptyState: document.querySelector("#favoriteEmptyState"),
    favoriteIndexButton: document.querySelector("#favoritesView [data-open-index]"),
    exportFavorites: document.querySelector("#exportFavorites"),
    importFavoritesButton: document.querySelector("#importFavoritesButton"),
    importFavoritesFile: document.querySelector("#importFavoritesFile"),
    indexDrawer: document.querySelector("#indexDrawer"),
    indexDrawerFilter: document.querySelector("#indexDrawerFilter"),
    indexDrawerEmpty: document.querySelector("#indexDrawerEmpty"),
    indexDrawerNav: document.querySelector("#indexDrawerNav"),
    toast: document.querySelector("#toast"),
    topLink: document.querySelector(".top-link")
  };

  const collator = new Intl.Collator(["ko", "ja", "en"], {
    numeric: true,
    sensitivity: "base"
  });

  const aliasMap = {
    "164": "이치로쿠욘",
    "40mP": "40미터P",
    "BUMP OF CHICKEN": "범프 오브 치킨",
    "DECO*27": "데코니나",
    "EasyPop": "이지팝",
    "Giga": "기가",
    "Kanaria": "카나리아",
    "Orangestar": "오렌지스타",
    "TAK": "탁",
    "doriko": "도리코",
    "kemu": "케무",
    "wowaka": "현실도피P",
    "じん(自然の敵P)": "진",
    "黒うさP": "흑토끼P",
    "かにみそP": "카니미소P",
    "ゆうゆP": "유우유P",
    "Junky": "정키",
    "HarryP": "하리P",
    "R Sound Design": "R 사운드 디자인",
    "すりぃ": "스리이",
    "なきそ": "나키소",
    "LET ME KNOW": "렛 미 노우",
    "indigo la End": "인디고 라 엔드",
    "ryo": "료",
    "KEI": "케이",
    "いよわ": "이요와",
    "てにをは": "테니오하",
    "とあ": "토아",
    "まらしぃ": "마라시",
    "みきとP": "미키토P",
    "まふまふ": "마후마후",
    "花たん": "하나땅",
    "上北健": "카미키타 켄",
    "KK(上北健)": "카미키타 켄",
    "Reol": "레오루",
    "REOL": "레오루",
    "れをる": "레오루",
    "ウォルピスカーター": "월피스 카터",
    "GARNiDELiA": "가르니데리아",
    "ナユタン星人": "나유탄 성인",
    "バルーン": "벌룬",
    "巡音ルカ": "메구리네 루카",
    "椎名もた": "시이나 모타",
    "ツミキ": "츠미키",
    "可不": "카후",
    "HoneyWorks": "허니웍스",
    "YASUHIRO(康寛)": "야스히로",
    "灯油": "등유",
    "かぴ": "카피",
    "jon-YAKITORY": "존 야키토리",
    "手嶌葵": "테시마 아오이",
    "しぐれうい": "시구레 우이",
    "サツキ": "사츠키",
    "くらげP": "쿠라게P",
    "和田たけあき(くらげP)": "와다 타케아키(쿠라게P)",
    "ピノキオピー": "피노키오피",
    "吉本おじさん": "요시모토 오지상",
    "雨衣": "우이",
    "音街ウナ": "오토마치 우나",
    "かいりきベア": "카이리키 베어",
    "蝶々P": "쵸쵸P",
    "初音ミク": "하츠네 미쿠",
    "鏡音リン": "카가미네 린",
    "鏡音レン": "카가미네 렌",
    "重音テト": "카사네 테토",
    "Kobo Kanaeru": "코보 카나에루",
    "星街すいせい": "호시마치 스이세이",
    "아이리 칸나": "아이리칸나",
    "トゲナシトゲアリ": "토게나시 토게아리",
    "Ado": "아도",
    "Aimer": "에메",
    "KANA-BOON": "카나분",
    "LiSA": "리사",
    "ZONE": "존",
    "Galileo Galilei": "갈릴레오 갈릴레이",
    "鈴木このみ": "스즈키 코노미",
    "μ's": "뮤즈",
    "Claire Littley": "클레어 리틀리",
    "Arianne": "아리안",
    "TrySail": "트라이세일",
    "結束バンド": "결속 밴드",
    "桜高軽音部": "사쿠라고교 경음악부",
    "放課後ティータイム": "방과 후 티타임",
    "鈴木雅之": "스즈키 마사유키",
    "Yunomi": "유노미",
    "美波": "미나미",
    "MONGOL800": "몽골800",
    "Mrs. GREEN APPLE": "미세스 그린 애플",
    "MyGO!!!!!": "MyGO!",
    "RADWIMPS": "래드윔프스",
    "SPYAIR": "스파이에어",
    "TK from 凛として時雨": "TK from 린토시테시구레",
    "凛として時雨": "린토시테시구레",
    "YOASOBI": "요아소비",
    "ONE OK ROCK": "원 오크 록",
    "ORANGE RANGE": "오렌지 렌지",
    "UVERworld": "우버월드",
    "eill": "에일",
    "milet": "밀레",
    "milet & Aimer & 幾田りら": "밀레·에메·이쿠타 리라",
    "imase & なとり": "이마세·나토리",
    "幾田りら": "이쿠타 리라",
    "supercell": "슈퍼셀",
    "いきものがかり": "이키모노가카리",
    "なとり": "나토리",
    "アイナ・ジ・エンド": "아이나 디 엔드",
    "キタニタツヤ": "키타니 타츠야",
    "ヒグチアイ": "히구치 아이",
    "優里": "유우리",
    "和田光司": "와다 코지",
    "小野正利": "오노 마사토시",
    "高橋洋子": "타카하시 요코",
    "Official髭男dism": "오피셜히게단디즘",
    "King Gnu": "킹누",
    "米津玄師": "요네즈 켄시",
    "ヨルシカ": "요루시카",
    "ASIAN KUNG-FU GENERATION": "아시안 쿵푸 제너레이션",
    "サカナクション": "사카낙션",
    "クリープハイプ": "크리프하이프",
    "ポルノグラフィティ": "포르노그라피티",
    "Eve": "이브",
    "女王蜂": "여왕벌",
    "Vaundy": "바운디",
    "back number": "백 넘버",
    "あいみょん": "아이묭",
    "こっちのけんと": "콧치노켄토",
    "Creepy Nuts": "크리피 너츠",
    "Saucy Dog": "사우시 도그",
    "UNISON SQUARE GARDEN": "유니즌 스퀘어 가든",
    "ナナヲアカリ": "나나오 아카리",
    "マカロニえんぴつ": "마카로니 엔피츠",
    "松田聖子": "마츠다 세이코",
    "松原みき": "마츠바라 미키",
    "amazarashi": "아마자라시",
    "tuki.": "츠키",
    "SEKAI NO OWARI": "세카이노 오와리",
    "sumika": "스미카",
    "涼宮ハルヒ / 平野綾": "스즈미야 하루히 / 히라노 아야",
    "チョーキューメイ": "초큐메이",
    "X-JAPAN": "엑스재팬",
    "Leina": "레이나",
    "椎名林檎": "시이나 링고",
    "椎名純平": "시이나 준페이",
    "Novelbright": "노벨브라이트",
    "星野源": "호시노 겐",
    "緑黄色社会": "녹황색사회",
    "DISH//": "디쉬",
    "yama": "야마",
    "ロクデナシ": "로쿠데나시",
    "冨岡愛": "토미오카 아이",
    "尾崎豊": "오자키 유타카",
    "『ユイカ』": "유이카",
    "Tani Yuuki": "타니 유우키",
    "シド": "시드",
    "Hump Back": "험프 백",
    "藤井風": "후지이 카제",
    "imase": "이마세",
    "CUTIE STREET": "큐티 스트리트",
    "CANDY TUNE": "캔디 튠",
    "楽音": "사사네",
    "ALIA": "알리아",
    "AKASAKI": "아카사키",
    "Penthouse": "펜트하우스",
    "TRAP CHICK": "트랩칙",
    "月見 ヤチヨ": "루나미 야치요",
    "早見沙織": "하야미 사오리",
    "ずっと真夜中でいいのに。": "즛토마요"
  };
  const searchAliasMap = {
    "ヨルシカ": ["Yorushika"],
    "藤井風": ["Fujii Kaze", "후지이카제"],
    "椎名林檎": ["링고", "Sheena Ringo"],
    "宝鐘マリン": ["마린 선장", "Houshou Marine"],
    "YOASOBI": ["요아소비", "ヨアソビ"],
    "BUMP OF CHICKEN": ["범프"],
    "DECO*27": ["데코27", "데코 니나"],
    "wowaka": ["와우아카"],
    "じん(自然の敵P)": ["진P", "자연의 적P"],
    "初音ミク": ["미쿠"],
    "鏡音リン": ["린"],
    "鏡音レン": ["렌"],
    "巡音ルカ": ["루카"],
    "重音テト": ["테토"],
    "星街すいせい": ["스이세이", "스이쨩", "스이짱", "Hoshimachi Suisei"],
    "아이리 칸나": ["칸나"],
    "Official髭男dism": ["히게단", "히게단디즘", "Higedan", "Official Hige Dandism"],
    "米津玄師": ["켄시", "요네즈", "Kenshi Yonezu", "Yonezu Kenshi"],
    "ASIAN KUNG-FU GENERATION": ["아지캉", "아시안 쿵푸 제너레이션"],
    "Aimer": ["에이머"],
    "Creepy Nuts": ["크리피"],
    "Mrs. GREEN APPLE": ["미세스", "미세스그린애플"],
    "ONE OK ROCK": ["원오크", "원오크록", "원옥록", "OOR"],
    "ORANGE RANGE": ["오렌지레인지"],
    "RADWIMPS": ["래드"],
    "SEKAI NO OWARI": ["세카오와", "세카이노오와리"],
    "ポルノグラフィティ": ["포르노"],
    "緑黄色社会": ["료쿠샤카"],
    "ずっと真夜中でいいのに。": ["즈토마요", "즛토마요", "ZUTOMAYO"]
  };
  const normalizedAliasMap = new Map(
    Object.entries(aliasMap).map(([name, alias]) => [normalizeIdentity(name), alias])
  );
  const normalizedSearchAliasMap = new Map(
    Object.entries(searchAliasMap).map(([name, aliases]) => [normalizeIdentity(name), aliases])
  );
  const groupInfoCache = new WeakMap();
  const orderCache = new Map();
  const searchFieldCache = new WeakMap();
  const chipCache = new WeakMap();
  const artistAliasCache = new WeakMap();
  const groupIdsCache = new WeakMap();
  let sectionSequence = 0;
  let selectedNumber = null;
  let sectionPrefix = "main";
  let activeIndexId = "";
  let indexScrollFrame = 0;
  let searchTimer = 0;
  let favoriteSearchTimer = 0;
  let scrollSaveTimer = 0;
  let indexDrawerTrigger = null;
  let drawerScrollY = null;
  let isComposingSearch = false;
  let isComposingFavoriteSearch = false;
  let viewportFrame = 0;
  let suggestionIndex = null;
  let cachedSearch = null;
  const categorySongCache = new Map();
  const pageState = {
    main: restorePageState(savedBrowseState.pages?.main),
    favorites: restorePageState(savedBrowseState.pages?.favorites)
  };
  let visibleSuggestions = [];
  let activeSuggestionIndex = -1;

  const savedPages = savedBrowseState.tabPages || {};
  const tabPages = {};
  const tabSorts = {};
  const favoriteIcon = document.querySelector("#navFavorites svg");
  const folderFilter = document.getElementById("folderFilter");
  const allMatches = document.getElementById("allMatches");
  const queueKey = "flylist:queue";
  const recentKey = "flylist:recent-songs";
  let queue = loadList(queueKey);
  let recent = loadList(recentKey);
  let activeFolder = "";
  let directory = [];
  let initialFilter = "";
  let copyTimer;
  init();
  setupLibrary();
  document.getElementById("loadState").remove();
  document.querySelector(".bottom-nav").hidden = false;
  document.querySelector(".site-footer").hidden = false;

  function init() {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    els.searchInput.value = typeof savedBrowseState.query === "string" ? savedBrowseState.query : "";
    els.favoriteSearchInput.value = typeof savedBrowseState.favoriteQuery === "string" ? savedBrowseState.favoriteQuery : "";
    if (state.category === savedBrowseState.category && !savedBrowseState.tabSorts) tabSorts[state.category] = state.sort;
    renderStats();
    renderGuidePicks();
    bindEvents();
    syncViewFromLocation();
  }

  function bindEvents() {
    document.querySelectorAll("[data-pagination]").forEach(nav => {
      nav.addEventListener("click", event => {
        const button = event.target.closest("[data-page-step]");
        if (button) changePage(nav.dataset.pagination, pageState[nav.dataset.pagination].page + Number(button.dataset.pageStep));
      });
      nav.addEventListener("change", event => {
        if (event.target.matches("[data-page-select]")) changePage(nav.dataset.pagination, Number(event.target.value));
      });
    });
    const updateSearch = () => {
      state.query = normalize(els.searchInput.value);
      renderSearchSuggestions();
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => {
        if (state.view === "main") renderMain();
      }, 100);
    };
    els.searchInput.addEventListener("compositionstart", () => {
      isComposingSearch = true;
      window.clearTimeout(searchTimer);
      closeSearchSuggestions();
    });
    els.searchInput.addEventListener("compositionend", () => {
      isComposingSearch = false;
      updateSearch();
    });
    els.searchInput.addEventListener("input", event => {
      if (!isComposingSearch && !event.isComposing) updateSearch();
    });

    els.searchInput.addEventListener("focus", () => renderSearchSuggestions());
    els.searchInput.addEventListener("keydown", handleSearchKeydown);
    els.searchForm.addEventListener("focusout", event => {
      if (event.relatedTarget && !els.searchForm.contains(event.relatedTarget)) closeSearchSuggestions();
    });
    els.searchSuggestions.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      els.searchInput.focus();
      closeSearchSuggestions();
    });

    els.searchForm.addEventListener("submit", event => {
      event.preventDefault();
      submitMainSearch();
    });

    els.searchSuggestionList.addEventListener("click", event => {
      const removeButton = event.target.closest(".recent-remove");
      if (removeButton) {
        removeRecentSearch(removeButton.dataset.query);
        els.searchInput.focus();
        renderSearchSuggestions(true);
        return;
      }
      const option = event.target.closest(".search-suggestion-option");
      if (!option) return;
      const suggestion = visibleSuggestions[Number(option.dataset.index)];
      if (suggestion) selectSuggestion(suggestion);
    });

    els.clearRecentSearches.addEventListener("click", () => {
      state.recentSearches = [];
      saveRecentSearches();
      els.searchInput.focus();
      renderSearchSuggestions(true);
    });

    els.clearSearch.addEventListener("click", () => {
      els.searchInput.value = "";
      state.query = "";
      window.clearTimeout(searchTimer);
      els.searchInput.focus();
      renderMain();
      renderSearchSuggestions();
    });

    els.sortSelect.addEventListener("change", () => {
      state.sort = els.sortSelect.value;
      tabPages["main:" + state.category] = 1;
      tabSorts[state.category] = state.sort;
      renderMain();
      setCurrentScrollPosition(0);
      restoreCurrentScrollPosition();
    });

    for (const tabs of [els.categoryTabs, els.favoriteCategoryTabs]) {
      tabs.addEventListener("keydown", moveTabFocus);
    }
    els.categoryTabs.addEventListener("click", event => {
      const tab = event.target.closest(".tab");
      if (!tab) return;
      const category = tab.dataset.category;
      if (category === "즐겨찾기") {
        openFavorites(true);
        return;
      }
      saveCurrentScrollPosition();
      state.category = category;
      renderTabs();
      renderMain();
      els.categoryTabs.querySelector('[aria-selected="true"]').focus({ preventScroll: true });
      restoreCurrentScrollPosition();
    });

    els.favoriteCategoryTabs.addEventListener("click", event => {
      const tab = event.target.closest(".favorite-tab");
      if (!tab) return;
      saveCurrentScrollPosition();
      state.favoriteCategory = tab.dataset.category;
      renderFavorites();
      els.favoriteCategoryTabs.querySelector('[aria-selected="true"]').focus({ preventScroll: true });
      restoreCurrentScrollPosition();
    });

    const updateFavoriteSearch = () => {
      state.favoriteQuery = normalize(els.favoriteSearchInput.value);
      window.clearTimeout(favoriteSearchTimer);
      favoriteSearchTimer = window.setTimeout(() => {
        if (state.view === "favorites") renderFavorites();
      }, 100);
    };
    els.favoriteSearchInput.addEventListener("compositionstart", () => {
      isComposingFavoriteSearch = true;
      window.clearTimeout(favoriteSearchTimer);
    });
    els.favoriteSearchInput.addEventListener("compositionend", () => {
      isComposingFavoriteSearch = false;
      updateFavoriteSearch();
    });
    els.favoriteSearchInput.addEventListener("input", event => {
      if (!isComposingFavoriteSearch && !event.isComposing) updateFavoriteSearch();
    });
    els.favoriteSearchForm.addEventListener("submit", event => {
      event.preventDefault();
      if (isComposingFavoriteSearch) return;
      state.favoriteQuery = normalize(els.favoriteSearchInput.value);
      renderFavorites();
      finishMobileSearch();
    });
    els.clearFavoriteSearch.addEventListener("click", () => {
      els.favoriteSearchInput.value = "";
      state.favoriteQuery = "";
      els.favoriteSearchInput.focus();
      setCurrentScrollPosition(0);
      renderFavorites();
    });
    els.favoriteModeControl.addEventListener("click", event => {
      const button = event.target.closest("[data-favorite-mode]");
      if (!button || button.dataset.favoriteMode === state.favoriteMode) return;
      saveCurrentScrollPosition();
      state.favoriteMode = button.dataset.favoriteMode === "group" ? "group" : "quick";
      saveFavoriteMode();
      renderFavorites();
      restoreCurrentScrollPosition();
    });

    els.favoritesBack.addEventListener("click", () => {
      if (location.hash === "#favorites" && history.state?.flylistReturn) {
        history.back();
      } else {
        if (location.hash === "#favorites") {
          history.replaceState({ view: "main" }, "", `${location.pathname}${location.search}`);
        }
        showMainView();
      }
    });

    [els.songList, els.favoriteSongList].forEach(list => {
      list.addEventListener("click", handleListClick);
    });
    document.getElementById("navHome").addEventListener("click", goHome);
    document.querySelector(".brand-home").addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      goHome();
    });
    document.getElementById("navSearch").addEventListener("click", focusSearch);
    document.addEventListener("keydown", event => {
      if (event.defaultPrevented || event.isComposing || !els.indexDrawer.hidden || document.querySelector("dialog[open]")) return;
      if (event.key === "Escape" && els.favoriteManage.open) {
        els.favoriteManage.open = false;
        els.favoriteManage.querySelector("summary").focus();
        return;
      }
      if (event.key === "/" && !event.altKey && !event.ctrlKey && !event.metaKey
          && !event.target.closest("input, textarea, select, [contenteditable]")) {
        event.preventDefault();
        focusSearch();
      } else if (event.key === "Escape" && selectedNumber && !event.target.matches("input")) {
        closeSongDetails();
      }
    });
    document.getElementById("navFavorites").addEventListener("click", () => openFavorites(true));
    document.querySelectorAll("[data-open-index]").forEach(button => {
      button.addEventListener("click", openIndexDrawer);
    });
    document.querySelectorAll("[data-close-index]").forEach(button => {
      button.addEventListener("click", closeIndexDrawer);
    });
    els.indexDrawerNav.addEventListener("click", event => {
      const button = event.target.closest("[data-target]");
      if (!button) return;
      closeIndexDrawer();
      goToEntry(directory[Number(button.dataset.target)]);
    });
    els.indexDrawerFilter.addEventListener("input", () => {
      filterIndexItems(els.indexDrawerNav, els.indexDrawerFilter.value, els.indexDrawerEmpty);
    });

    window.addEventListener("storage", event => {
      if (event.key === null || Object.values(favoriteKeys).includes(event.key)) syncStoredFavorites();
    });
    window.addEventListener("pageshow", event => {
      if (event.persisted) syncStoredFavorites();
    });
    els.favoriteManage.addEventListener("click", event => {
      if (!event.target.closest("button")) return;
      els.favoriteManage.open = false;
      els.favoriteManage.querySelector("summary").focus({ preventScroll: true });
    });
    els.exportFavorites.addEventListener("click", exportFavorites);
    els.importFavoritesButton.addEventListener("click", () => els.importFavoritesFile.click());
    els.importFavoritesFile.addEventListener("change", importFavorites);
    els.topLink.addEventListener("click", scrollToPageTop);
    [els.emptyState, els.favoriteEmptyState].forEach(empty => {
      empty.addEventListener("click", event => {
        if (!event.target.closest("[data-reset-filters]")) return;
        if (state.view === "favorites") {
          activeFolder = "";
          state.favoriteCategory = "전체";
          state.favoriteQuery = "";
          els.favoriteSearchInput.value = "";
          renderFavorites();
        } else {
          state.category = "전체";
          renderTabs();
          renderMain();
        }
      });
    });
    els.toast.addEventListener("focusin", () => clearTimeout(showToast.timer));
    els.toast.addEventListener("focusout", () => {
      showToast.timer = setTimeout(() => els.toast.classList.remove("is-visible"), 8000);
    });

    window.addEventListener("popstate", syncViewFromLocation);
    window.addEventListener("pagehide", saveCurrentScrollPosition);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) saveCurrentScrollPosition();
    });
    window.addEventListener("scroll", () => {
      els.topLink.hidden = window.scrollY < 360;
      scheduleIndexActivation();
      window.clearTimeout(scrollSaveTimer);
      scrollSaveTimer = window.setTimeout(saveCurrentScrollPosition, 180);
    }, { passive: true });
    window.addEventListener("resize", () => {
      scheduleIndexActivation();
      syncVisualViewport();
      revealSelectedTab(els.categoryTabs);
    }, { passive: true });
    document.addEventListener("keydown", handleDrawerKeydown);
    document.addEventListener("focusin", syncEditingState);
    document.addEventListener("focusout", () => setTimeout(syncEditingState, 0));
    window.visualViewport?.addEventListener("resize", syncVisualViewport, { passive: true });
    window.visualViewport?.addEventListener("scroll", syncVisualViewport, { passive: true });
    syncVisualViewport();
    document.addEventListener("pointerdown", event => {
      if (!els.searchForm.contains(event.target)) closeSearchSuggestions();
      if (!els.favoriteManage.contains(event.target)) els.favoriteManage.open = false;
    });
  }

  function goHome() {
    closeSearchSuggestions();
    selectedNumber = null;
    state.category = "전체";
    state.query = "";
    els.searchInput.value = "";
    pageState.main.page = 1;
    tabPages["main:전체"] = 1;
    state.scrollPositions["main:전체:page:1"] = 0;
    if (location.hash === "#favorites") {
      els.favoritesBack.click();
    } else {
      showMainView();
    }
  }

  function focusSearch() {
    selectedNumber = null;
    syncSongSelection();
    const input = state.view === "favorites" ? els.favoriteSearchInput : els.searchInput;
    input.focus({ preventScroll: true });
    input.select();
    if (input.getBoundingClientRect().top < 0) scrollInstantlyTo(input.closest("form"));
  }

  function moveTabFocus(event) {
    const tabs = [...event.currentTarget.children].filter(tab => tab.getClientRects().length);
    const i = tabs.indexOf(event.target);
    if (i < 0) return;
    const keys = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
    if (event.currentTarget === els.categoryTabs && window.matchMedia("(min-width: 720px)").matches) {
      keys.ArrowDown = i + 1;
      keys.ArrowUp = i - 1;
    }
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    tabs[(keys[event.key] + tabs.length) % tabs.length].focus();
  }

  function scrollInstantlyTo(target) {
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, Math.max(0, target.getBoundingClientRect().top + window.scrollY - 12));
    root.style.scrollBehavior = previousBehavior;
  }

  function finishMobileSearch() {
    if (!window.matchMedia("(max-width: 719px), (pointer: coarse)").matches) return;
    document.activeElement?.blur();
    syncEditingState();
    const target = state.view === "favorites" ? els.favoriteSearchForm : els.searchForm;
    requestAnimationFrame(() => scrollInstantlyTo(target));
  }

  function scrollToPageTop(event) {
    event.preventDefault();
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth";
    const target = state.view === "favorites" ? els.favoritesBack : document.querySelector(".brand-home");
    target.focus({ preventScroll: true });
    window.scrollTo({ top: 0, left: 0, behavior });
  }

  function handleSearchKeydown(event) {
    if (isComposingSearch || event.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter") {
      event.preventDefault();
      submitMainSearch();
      return;
    }
    if (event.key === "Escape" && !els.searchSuggestions.hidden) {
      event.preventDefault();
      event.stopPropagation();
      closeSearchSuggestions();
      return;
    }
    if (event.key === "Tab" && (event.shiftKey || els.clearRecentSearches.hidden)) {
      closeSearchSuggestions();
      return;
    }
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    if (els.searchSuggestions.hidden) renderSearchSuggestions();
    if (!visibleSuggestions.length) return;
    event.preventDefault();
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const nextIndex = activeSuggestionIndex < 0
      ? direction > 0 ? 0 : visibleSuggestions.length - 1
      : (activeSuggestionIndex + direction + visibleSuggestions.length) % visibleSuggestions.length;
    setActiveSuggestion(nextIndex);
  }

  function submitMainSearch() {
    if (isComposingSearch) return;
    if (activeSuggestionIndex >= 0 && visibleSuggestions[activeSuggestionIndex]) {
      selectSuggestion(visibleSuggestions[activeSuggestionIndex]);
      return;
    }
    const query = els.searchInput.value.trim();
    state.query = normalize(query);
    if (query) rememberSearch(query);
    closeSearchSuggestions();
    renderMain();
    finishMobileSearch();
  }

  function renderSearchSuggestions(force = false) {
    if (isComposingSearch || (!force && document.activeElement !== els.searchInput)) return;
    const rawQuery = els.searchInput.value.trim();
    visibleSuggestions = rawQuery
      ? getSearchSuggestions(rawQuery)
      : state.recentSearches.map(value => ({ type: "recent", label: value, value, meta: "최근 검색어" }));
    activeSuggestionIndex = -1;
    els.searchInput.removeAttribute("aria-activedescendant");
    // History has a second action per row. Keep these buttons out of the listbox.
    const historyOpen = !rawQuery && visibleSuggestions.length > 0;
    const popup = historyOpen ? "grid" : "listbox";
    els.searchInput.setAttribute("aria-haspopup", popup);
    els.searchSuggestionList.setAttribute("role", popup);
    els.searchSuggestionList.setAttribute("aria-label", historyOpen ? "최근 검색어" : "검색 제안");
    els.searchSuggestionList.replaceChildren(...visibleSuggestions.map((suggestion, index) => {
      const row = document.createElement("div");
      row.className = "search-suggestion-row";

      const option = document.createElement("button");
      option.type = "button";
      option.id = `search-suggestion-${index}`;
      option.className = "search-suggestion-option";
      option.dataset.index = String(index);
      option.tabIndex = -1;
      if (!historyOpen) {
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");
      }

      const text = document.createElement("span");
      text.className = "search-suggestion-text";
      const label = document.createElement("strong");
      label.textContent = suggestion.label;
      const meta = document.createElement("small");
      meta.textContent = suggestion.meta;
      text.append(label, meta);
      option.append(text);
      if (historyOpen) {
        row.setAttribute("role", "row");
        const entry = document.createElement("div");
        entry.setAttribute("role", "gridcell");
        entry.append(option);
        const action = document.createElement("div");
        action.setAttribute("role", "gridcell");
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "recent-remove";
        remove.dataset.query = suggestion.value;
        remove.setAttribute("aria-label", `${suggestion.value} 최근 검색어 삭제`);
        remove.title = "최근 검색어 삭제";
        remove.textContent = "×";
        action.append(remove);
        row.append(entry, action);
      } else {
        row.append(option);
      }
      return row;
    }));

    const hasSuggestions = visibleSuggestions.length > 0;
    els.searchSuggestions.hidden = !hasSuggestions;
    els.searchInput.setAttribute("aria-expanded", String(hasSuggestions));
    els.clearRecentSearches.hidden = Boolean(rawQuery) || !state.recentSearches.length;
  }

  function closeSearchSuggestions() {
    els.searchSuggestions.hidden = true;
    els.searchInput.setAttribute("aria-expanded", "false");
    els.searchInput.removeAttribute("aria-activedescendant");
    visibleSuggestions = [];
    activeSuggestionIndex = -1;
  }

  function setActiveSuggestion(index) {
    activeSuggestionIndex = index;
    els.searchSuggestionList.querySelectorAll(".search-suggestion-option").forEach((option, optionIndex) => {
      const active = optionIndex === index;
      const cell = option.closest('[role="gridcell"]') || option;
      cell.setAttribute("aria-selected", String(active));
      option.classList.toggle("is-active", active);
      if (active) {
        els.searchInput.setAttribute("aria-activedescendant", option.id);
        option.scrollIntoView({ block: "nearest" });
      }
    });
  }

  function selectSuggestion(suggestion) {
    const { song, value } = suggestion;
    // Suggestions span the catalog, even when the results below are filtered.
    const scope = getCategorySongs(state.category);
    if (scope !== songs) {
      const search = prepareSearch(value);
      const inScope = song ? scope.includes(song) : scope.some(item => scoreSong(item, search));
      if (!inScope) state.category = "전체";
    }
    const ambiguous = song && songs.some(other => other !== song && other.titleKo === song.titleKo);
    applySearchQuery(ambiguous ? song.number : value);
  }

  function applySearchQuery(value) {
    const query = String(value || "").trim();
    if (!query) return;
    if (categories.includes(query)) {
      state.category = query;
      els.searchInput.value = "";
      state.query = "";
    } else {
      els.searchInput.value = query;
      state.query = normalize(query);
      rememberSearch(query);
    }
    closeSearchSuggestions();
    if (state.view === "favorites") {
      history.pushState({ view: "main" }, "", `${location.pathname}${location.search}`);
      showMainView();
    } else {
      renderTabs();
      renderMain();
    }
    finishMobileSearch();
  }

  function handleListClick(event) {
    if (event.target.closest(".detail-close")) {
      closeSongDetails();
      return;
    }
    const selectButton = event.target.closest(".song-select");
    if (selectButton) {
      selectedNumber = selectedNumber === selectButton.dataset.number ? null : selectButton.dataset.number;
      if (selectedNumber) rememberSong(selectedNumber);
      syncSongSelection();
      selectButton.closest(".song-card").scrollIntoView({ block: "nearest", behavior: "instant" });
      return;
    }
    const tagOverflow = event.target.closest(".song-tag-more");
    if (tagOverflow) {
      const row = tagOverflow.closest(".song-tags");
      const expanded = tagOverflow.getAttribute("aria-expanded") === "true";
      row.querySelectorAll(".song-tag.is-extra").forEach(tag => {
        tag.hidden = expanded;
      });
      tagOverflow.setAttribute("aria-expanded", String(!expanded));
      tagOverflow.setAttribute("aria-label", expanded
        ? `+${tagOverflow.dataset.extraCount} 태그 더 보기`
        : "추가 태그 줄이기");
      tagOverflow.textContent = expanded ? `+${tagOverflow.dataset.extraCount}` : "줄이기";
      tagOverflow.scrollIntoView({ block: "nearest", behavior: "instant" });
      return;
    }

    const searchChip = event.target.closest(".song-tag[data-search-query]");
    if (searchChip) {
      state.category = "전체";
      applySearchQuery(searchChip.dataset.searchQuery);
      scrollInstantlyTo(els.searchForm);
      return;
    }

    const favoriteButton = event.target.closest(".favorite");
    if (favoriteButton) {
      toggleSongFavorite(favoriteButton.dataset.number);
      renderCurrentView();
      bumpFavorite(`[data-number="${favoriteButton.dataset.number}"]`);
      return;
    }

    const groupFavorite = event.target.closest(".group-favorite");
    if (groupFavorite) {
      toggleGroupFavorite(groupFavorite.dataset.groupId);
      renderCurrentView();
      bumpFavorite(`[data-group-id="${cssEscape(groupFavorite.dataset.groupId)}"]`);
      return;
    }

    const numberButton = event.target.closest(".song-number");
    if (numberButton) copyNumber(numberButton.dataset.number);
  }

  function renderCurrentView() {
    if (state.view !== "favorites") {
      refreshFavoriteButtons(els.songList);
      return;
    }
    const focused = document.activeElement;
    const target = focused.closest("[data-song]");
    const previous = [...els.favoriteSongList.querySelectorAll(".song-card")].indexOf(target);
    renderFavorites();
    if (previous < 0) return;
    const cards = els.favoriteSongList.querySelectorAll(".song-card");
    const next = els.favoriteSongList.querySelector(`[data-song="${target.dataset.song}"]`)
      || cards[Math.min(previous, cards.length - 1)];
    const selector = focused.matches(".favorite") ? ".favorite" : focused.matches(".song-number") ? ".song-number" : ".song-select";
    const control = next?.querySelector(selector) || els.favoriteEmptyState.querySelector("button") || els.favoriteSearchInput;
    control.focus({ preventScroll: true });
  }

  function refreshFavoriteButtons(root) {
    root.querySelectorAll(".favorite").forEach(button => {
      const song = songsByNumber.get(button.dataset.number);
      const pressed = song ? isSongFavorite(song) : false;
      button.setAttribute("aria-pressed", String(pressed));
    });
    root.querySelectorAll(".group-favorite").forEach(button => {
      const pressed = state.artistFavorites.has(button.dataset.groupId);
      button.setAttribute("aria-pressed", String(pressed));
    });
  }

  function renderStats() {
    els.stats.innerHTML = `현재 <strong>${songs.length}곡</strong> 수록`;
  }

  function renderGuidePicks() {
    const recent = songs.filter(song => song.updateType === "new").slice(0, 3);
    if (!recent.length) return;
    const guide = document.querySelector("#mascotGuide");
    const title = document.createElement("h2");
    title.textContent = "최근 추가곡";
    guide.append(title);
    for (const song of recent) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "guide-pick";
      const label = document.createElement("span");
      label.textContent = song.titleKo;
      const artist = document.createElement("small");
      artist.textContent = song.artist;
      label.append(artist);
      button.append(label, document.createTextNode("↗"));
      button.addEventListener("click", () => {
        state.category = "전체";
        applySearchQuery(song.number);
        els.searchInput.focus();
        closeSearchSuggestions();
      });
      guide.append(button);
    }
  }

  function linkTabs(container, panel) {
    [...container.children].forEach((button, i) => {
      const active = button.getAttribute("aria-selected") === "true";
      button.id = container.id + "-" + i;
      button.tabIndex = active ? 0 : -1;
      button.setAttribute("aria-controls", button.classList.contains("favorites-tab") ? "favoritesView" : panel.id);
      if (active) panel.setAttribute("aria-labelledby", button.id);
    });
    revealSelectedTab(container);
  }

  function renderTabs() {
    els.categoryTabs.replaceChildren(...categoryLabels.map(label => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `tab${label === "업데이트" ? " update-tab" : ""}${label === "즐겨찾기" ? " favorites-tab" : ""}`;
      button.dataset.category = label;
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", String(
        label === "즐겨찾기" ? state.view === "favorites" : state.view === "main" && state.category === label
      ));

      if (label === "업데이트") {
        const dot = document.createElement("span");
        dot.className = "update-dot";
        dot.setAttribute("aria-hidden", "true");
        button.append(dot, document.createTextNode(label));
      } else if (label === "즐겨찾기") {
        button.append(document.createTextNode(`${label} `));
        const heart = document.createElement("span");
        heart.className = "tab-heart";
        heart.setAttribute("aria-hidden", "true");
        heart.textContent = "♥";
        button.append(heart);
      } else {
        button.textContent = label;
      }
      return button;
    }));
    linkTabs(els.categoryTabs, els.mainView);
  }

  function renderFavoriteTabs() {
    const favoriteSongs = songs.filter(inFavoriteFolder);
    const tabs = favoriteCategoryLabels.map(label => {
      const count = label === "전체"
        ? favoriteSongs.length
        : favoriteSongs.filter(song => hasCategory(song, label)).length;
      return { label, count };
    }).filter(({ label, count }) => label === "전체" || count > 0 || state.favoriteCategory === label);
    els.favoriteCategoryTabs.replaceChildren(...tabs.map(({ label, count }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "favorite-tab";
      button.dataset.category = label;
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", String(state.favoriteCategory === label));
      const text = label === "버츄얼 아티스트" ? "버츄얼" : label;
      button.innerHTML = `<span>${escapeHtml(text)}</span><small>${count}</small>`;
      return button;
    }));
    linkTabs(els.favoriteCategoryTabs, els.favoriteSongList);
  }

  function revealSelectedTab(container) {
    requestAnimationFrame(() => {
      const selected = container.querySelector('[aria-selected="true"]');
      if (!selected || !container.getClientRects().length) return;
      const bounds = container.getBoundingClientRect();
      const tab = selected.getBoundingClientRect();
      if (tab.left < bounds.left) container.scrollLeft += tab.left - bounds.left - 4;
      else if (tab.right > bounds.right) container.scrollLeft += tab.right - bounds.right + 4;
    });
  }

  function syncMainControls() {
    if (state.query) {
      if (els.sortSelect.value !== "relevance") {
        els.sortSelect.replaceChildren(new Option("관련도순", "relevance"));
      }
      return;
    }
    const context = state.category === "아티스트별"
      ? "artist"
      : state.category === "업데이트" ? "update" : "flat";
    const options = sortOptions[context];
    const validValues = options.map(([value]) => value);
    const preferred = tabSorts[state.category] ?? savedBrowseState.tabSorts?.[state.category];
    state.sort = validValues.includes(preferred) ? preferred : options[0][0];
    tabSorts[state.category] = state.sort;

    const currentValues = [...els.sortSelect.options].map(option => option.value).join("|");
    if (currentValues !== validValues.join("|")) {
      els.sortSelect.replaceChildren(...options.map(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        return option;
      }));
    }
    els.sortSelect.value = state.sort;
  }

  function paginate(items, view, key, grouped) {
    const paging = pageState[view];
    const searching = view === "main" ? state.query : state.favoriteQuery;
    const tab = view === "main" ? "main:" + state.category : "favorites:" + state.favoriteCategory + ":" + state.favoriteMode + ":" + activeFolder;
    if (paging.key !== key) {
      paging.key = key;
      const last = tabPages[tab] ?? savedPages[tab];
      paging.page = !searching && Number.isSafeInteger(last) ? last : 1;
    }
    const pageSize = getPageSize(grouped);
    paging.totalPages = Math.max(1, Math.ceil(items.length / pageSize));
    paging.page = Math.max(1, Math.min(paging.page, paging.totalPages));
    if (!searching) tabPages[tab] = paging.page;
    const start = (paging.page - 1) * pageSize;
    document.querySelectorAll('[data-pagination="' + view + '"]').forEach(nav => {
      nav.hidden = paging.totalPages <= 1;
      nav.replaceChildren();
      if (nav.hidden) return;
      const range = document.createElement("span");
      range.className = "pagination-range";
      range.textContent = (start + 1) + " – " + Math.min(start + pageSize, items.length) + (grouped ? "개" : "곡");
      const total = document.createElement("span");
      total.className = "pagination-total";
      total.textContent = " / " + items.length.toLocaleString("ko-KR") + (grouped ? "개 묶음" : "곡");
      range.append(total);
      const controls = document.createElement("div");
      controls.className = "pagination-controls";
      const makeArrow = (step, label, disabled) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.pageStep = String(step);
        button.disabled = disabled;
        button.title = label;
        button.setAttribute("aria-label", label);
        button.innerHTML = '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'
          + (step < 0 ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6') + '"/></svg>';
        return button;
      };
      const select = document.createElement("select");
      select.dataset.pageSelect = "";
      select.setAttribute("aria-label", "페이지 선택");
      for (let page = 1; page <= paging.totalPages; page += 1) {
        const option = document.createElement("option");
        option.value = String(page);
        option.textContent = page + " / " + paging.totalPages;
        select.append(option);
      }
      select.value = String(paging.page);
      const pagePicker = document.createElement("div");
      pagePicker.className = "pagination-page";
      pagePicker.append(select);
      controls.append(makeArrow(-1, "이전 페이지", paging.page === 1), pagePicker,
        makeArrow(1, "다음 페이지", paging.page === paging.totalPages));
      nav.append(range, controls);
    });
    return items.slice(start, start + pageSize);
  }

  function restorePageState(value) {
    return {
      key: typeof value?.key === "string" ? value.key : "",
      page: Number.isSafeInteger(value?.page) && value.page > 0 ? value.page : 1,
      totalPages: 1
    };
  }

  function changePage(view, value) {
    const paging = pageState[view];
    if (!paging || !Number.isInteger(value)) return;
    const next = Math.max(1, Math.min(value, paging.totalPages));
    const step = document.activeElement?.dataset.pageStep;
    if (next === paging.page) return;
    saveCurrentScrollPosition();
    paging.page = next;
    view === "main" ? renderMain() : renderFavorites();
    requestAnimationFrame(() => {
      if (state.view !== view || paging.page !== next) return;
      const nav = document.querySelector(`[data-pagination="${view}"]`);
      const control = nav.querySelector(`[data-page-step="${step}"]:enabled`) || nav.querySelector("[data-page-select]");
      if (nav.getBoundingClientRect().top < 0 || nav.getBoundingClientRect().bottom > window.innerHeight) {
        scrollInstantlyTo(nav);
      }
      control?.focus({ preventScroll: true });
      saveCurrentScrollPosition();
    });
  }

  function renderMain() {
    window.clearTimeout(searchTimer);
    sectionSequence = 0;
    sectionPrefix = "main";
    syncMainControls();
    const filtered = getMainSongs();
    const entries = [];
    const label = state.category;
    els.resultSummary.textContent = state.query
      ? `검색 결과 · ${filtered.length}곡`
      : `${label} · ${filtered.length}곡`;
    els.emptyState.textContent = !state.query && state.category === "업데이트" ? "업데이트 목록이 없습니다." : "검색 결과가 없습니다.";
    els.emptyState.hidden = filtered.length > 0;
    if (!filtered.length && state.query && state.category === "전체") {
      const alternatives = getSearchSuggestions(els.searchInput.value).slice(0, 3);
      if (!alternatives.length) {
        els.emptyState.textContent = "검색 결과가 없습니다. 제목 일부나 초성, TJ 번호로 검색해 보세요.";
      }
      for (const suggestion of alternatives) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "empty-action";
        button.textContent = "혹시 " + suggestion.value + " 찾으셨나요?";
        button.addEventListener("click", () => selectSuggestion(suggestion));
        els.emptyState.append(button);
      }
    }
    if (!filtered.length && state.query && state.category !== "전체") {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "empty-action";
      button.dataset.resetFilters = "";
      button.textContent = "전체 곡에서 검색";
      els.emptyState.append(button);
    }
    allMatches.hidden = true;
    if (state.query && getCategorySongs(state.category) !== songs) {
      const search = prepareSearch(els.searchInput.value);
      const total = songs.filter(song => scoreSong(song, search) > 0).length;
      if (total > filtered.length) {
        allMatches.textContent = "현재 목록 밖에 " + (total - filtered.length) + "곡 더 있어요 · 전체 " + total + "곡 보기 →";
        allMatches.hidden = false;
        els.emptyState.hidden = true;
      }
    }
    els.songList.hidden = filtered.length === 0;

    els.updateSummary.hidden = state.category !== "업데이트" || Boolean(state.query);
    if (!els.updateSummary.hidden) renderUpdateSummary(filtered);

    els.sortSelect.disabled = Boolean(state.query);
    els.sortSelect.title = state.query ? "검색 중에는 관련도순으로 표시됩니다." : "";
    els.songList.classList.toggle("is-list-view", state.viewMode === "list" && state.category !== "아티스트별");
    els.songList.classList.toggle("is-card-view", state.viewMode === "card" || state.category === "아티스트별");
    const grouped = !state.query && state.category === "아티스트별";
    const forcedCategory = categories.includes(state.category) ? state.category : "";
    const orderKey = state.category + ":" + state.sort;
    if (!state.query && !orderCache.has(orderKey)) {
      const sorted = grouped ? groupSongs(filtered)
        : forcedCategory ? sortFlatSongs(filtered, forcedCategory)
          : categories.flatMap(category => sortFlatSongs(filtered.filter(song => song.category === category), category));
      orderCache.set(orderKey, sorted);
    }
    const ordered = state.query ? filtered : orderCache.get(orderKey);
    const pageItems = paginate(ordered, "main", JSON.stringify([state.category, state.query, state.sort]), grouped);
    const content = state.query
      ? buildSearchResults(pageItems)
      : grouped
        ? pageItems.map(group => makeCollapsibleGroup(group, entries))
        : buildFlatSections(
          pageItems,
          entries,
          categories.includes(state.category) ? state.category : ""
        );
    els.songList.replaceChildren(...content);
    syncSongSelection();
    els.mainIndexButton.hidden = Boolean(state.query) || ordered.length < 2;
    if (state.view === "main") state.indexSource = { ordered, grouped, forcedCategory };
    if (state.view === "main") activateIndex(entries);
    persistBrowseState();
  }

  function renderFavorites() {
    window.clearTimeout(favoriteSearchTimer);
    sectionSequence = 0;
    sectionPrefix = "favorites";
    renderFolderFilter();
    renderFavoriteTabs();
    const favoriteSearch = prepareSearch(els.favoriteSearchInput.value);
    const favoriteSongs = songs.filter(song => {
      const categoryMatched = state.favoriteCategory === "전체" || hasCategory(song, state.favoriteCategory);
      return categoryMatched && inFavoriteFolder(song)
        && (!state.favoriteQuery || scoreSong(song, favoriteSearch) > 0);
    });
    const entries = [];
    const artistCount = new Set(favoriteSongs.map(song => getFavoriteGroupInfo(song, song.category).id)).size;
    els.favoriteResultSummary.textContent = state.favoriteQuery
      ? `검색 결과 · ${favoriteSongs.length}곡`
      : `${favoriteSongs.length}곡 · ${artistCount}개 아티스트`;
    els.clearFavoriteSearch.hidden = !els.favoriteSearchInput.value;
    els.favoriteModeControl.querySelectorAll("[data-favorite-mode]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.favoriteMode === state.favoriteMode));
    });
    els.favoriteEmptyState.hidden = favoriteSongs.length > 0;
    els.favoriteEmptyState.textContent = state.favoriteQuery ? "검색 결과가 없습니다." : "즐겨찾기한 곡이 없습니다.";
    const noFavorites = !favoriteSongs.length && !songs.some(isSongFavorite);
    if (noFavorites && !activeFolder) {
      els.favoriteEmptyState.replaceChildren();
      const portrait = document.createElement("img");
      portrait.src = "./assets/heki-thinking.webp";
      portrait.alt = "고민하는 표정의 Heki";
      portrait.className = "empty-heki";
      portrait.width = 180;
      portrait.height = 180;
      const message = document.createElement("span");
      message.textContent = "아직 담은 곡이 없어요";
      const browse = document.createElement("button");
      browse.type = "button";
      browse.className = "empty-action";
      browse.textContent = "곡 찾기";
      browse.addEventListener("click", () => els.favoritesBack.click());
      els.favoriteEmptyState.append(portrait, message, browse);
    }
    if (!favoriteSongs.length && (activeFolder || (!noFavorites && (state.favoriteQuery || state.favoriteCategory !== "전체")))) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "empty-action";
      button.dataset.resetFilters = "";
      button.textContent = "모든 즐겨찾기 보기";
      els.favoriteEmptyState.append(button);
    }
    els.favoriteSongList.hidden = favoriteSongs.length === 0;
    els.favoriteSongList.classList.toggle("is-favorite-quick", state.favoriteMode === "quick");
    els.favoriteSongList.classList.toggle("is-favorite-grouped", state.favoriteMode === "group");
    els.favoritesView.classList.toggle("is-quick-mode", state.favoriteMode === "quick");
    const grouped = state.favoriteMode === "group";
    const favoriteCategories = state.favoriteCategory === "전체" ? categories : [state.favoriteCategory];
    const ordered = grouped
      ? favoriteCategories.flatMap(category => groupFavoriteSongs(favoriteSongs.filter(song => state.favoriteCategory === "전체" ? song.category === category : hasCategory(song, category)), category))
      : sortFavoriteSongs(favoriteSongs);
    const pageItems = paginate(ordered, "favorites", JSON.stringify([state.favoriteCategory, state.favoriteQuery, state.favoriteMode, activeFolder]), grouped);
    const content = grouped
      ? buildFavoriteSections(pageItems, entries)
      : buildFavoriteQuickList(pageItems);
    els.favoriteSongList.replaceChildren(...content);
    syncSongSelection();
    els.favoriteIndexButton.hidden = state.favoriteMode === "quick"
      || Boolean(state.favoriteQuery)
      || ordered.length < 2;
    if (state.view === "favorites") state.indexSource = { ordered, grouped };
    if (state.view === "favorites") activateIndex(entries);
    persistBrowseState();
  }

  function sortFavoriteSongs(items) {
    return [...items].sort((a, b) => {
      const categoryOrder = categories.indexOf(a.category) - categories.indexOf(b.category);
      if (state.favoriteCategory === "전체" && categoryOrder) return categoryOrder;
      const left = getFavoriteGroupInfo(a, a.category);
      const right = getFavoriteGroupInfo(b, b.category);
      return collator.compare(left.name, right.name)
        || collator.compare(a.titleKo, b.titleKo)
        || Number(a.number) - Number(b.number);
    });
  }

  function buildFavoriteQuickList(items) {
    const cards = document.createElement("div");
    cards.className = "cards favorite-quick-cards";
    items.forEach(song => {
      const card = makeSongCard(song);
      card.classList.add("favorite-quick-card");
      cards.append(card);
    });
    return [cards];
  }

  function renderUpdateSummary(updatedSongs) {
    const counts = countByCategory(updatedSongs);
    const typeCounts = updatedSongs.reduce((acc, song) => {
      const type = song.updateType === "modified" ? "modified" : "new";
      acc[type] += 1;
      return acc;
    }, { new: 0, modified: 0 });
    const latestDate = updatedSongs
      .map(song => song.updatedAt || "")
      .sort()
      .at(-1) || "";
    const dateLabel = latestDate ? latestDate.replace(/-/g, ".") : "UPDATE";

    els.updateSummary.innerHTML = `
      <div class="update-kicker"><span class="update-dot" aria-hidden="true"></span>${escapeHtml(dateLabel)} UPDATE</div>
      <div class="update-total-row">
        <strong>총 ${updatedSongs.length}곡</strong>
        <div class="update-kind-counts" aria-label="업데이트 유형">
          ${typeCounts.new ? `<span data-kind="new">신규 ${typeCounts.new}곡</span>` : ""}
          ${typeCounts.modified ? `<span data-kind="modified">수정 ${typeCounts.modified}곡</span>` : ""}
        </div>
        <div class="update-breakdown">
          ${categories.map(category => `<span data-category="${escapeHtml(category)}">${escapeHtml(category === "버츄얼 아티스트" ? "버츄얼" : category)} ${counts[category] || 0}곡</span>`).join("")}
        </div>
      </div>
    `;
  }

  function getMainSongs() {
    const categorySongs = getCategorySongs(state.category);
    if (!state.query) return categorySongs;
    const search = prepareSearch(els.searchInput.value);
    return categorySongs
      .map(song => ({ song, score: scoreSong(song, search) }))
      .filter(result => result.score > 0)
      .sort((a, b) => b.score - a.score
        || collator.compare(a.song.titleKo, b.song.titleKo)
        || Number(a.song.number) - Number(b.song.number))
      .map(result => result.song);
  }

  function getCategorySongs(category) {
    if (categorySongCache.has(category)) return categorySongCache.get(category);
    let filtered = songs;
    if (category === "업데이트") filtered = songs.filter(isUpdated);
    else if (categories.includes(category)) filtered = songs.filter(song => hasCategory(song, category));
    categorySongCache.set(category, filtered);
    return filtered;
  }

  function buildSearchResults(items) {
    const cards = document.createElement("div");
    cards.className = "cards search-result-cards";
    const categoryOverride = categories.includes(state.category) ? state.category : "";
    cards.append(...items.map(song => makeSongCard(song, categoryOverride)));
    return [cards];
  }

  function buildFlatSections(items, indexEntries, forcedCategory = "") {
    const sections = [];
    const sectionCategories = forcedCategory && forcedCategory !== "전체"
      ? [forcedCategory]
      : categories;

    sectionCategories.forEach(category => {
      const categorySongs = items.filter(song => forcedCategory
        ? hasCategory(song, category)
        : song.category === category);
      if (!categorySongs.length) return;

      const section = document.createElement("section");
      section.className = "song-section";
      section.dataset.accent = category;

      const title = document.createElement("h2");
      title.className = "section-title";
      title.id = nextSectionId("category");
      title.innerHTML = `${escapeHtml(category)} <small>${categorySongs.length}곡</small>`;
      section.append(title);
      indexEntries.push({ id: title.id, label: category, level: "category", category });

      const cards = document.createElement("div");
      cards.className = "cards";
      let previousGroupId = "";
      categorySongs.forEach(song => {
        const card = makeSongCard(song, forcedCategory ? category : "");
        if (state.sort === "artist") {
          const info = getGroupInfo(song, category);
          if (info.id !== previousGroupId) {
            card.id = nextSectionId("group");
            card.classList.add("flat-index-anchor");
            indexEntries.push({
              id: card.id,
              label: info.name,
              search: [formatGroupName(info), ...getSearchAliases(info.name)].join(" "),
              level: "group",
              category
            });
            previousGroupId = info.id;
          }
        }
        cards.append(card);
      });
      section.append(cards);
      sections.push(section);
    });
    return sections;
  }

  function buildFavoriteSections(groups, indexEntries) {
    const sections = [];
    categories.forEach(category => {
      const categoryGroups = groups.filter(group => group.info.category === category);
      const categorySongs = categoryGroups.flatMap(group => group.items);
      if (!categorySongs.length) return;

      const section = document.createElement("section");
      section.className = "song-section";
      section.dataset.accent = category;

      const title = document.createElement("h2");
      title.className = "section-title";
      title.id = nextSectionId("category");
      title.innerHTML = `${escapeHtml(category)} <small>${categorySongs.length}곡</small>`;
      section.append(title);
      indexEntries.push({ id: title.id, label: category, level: "category", category });

      categoryGroups.forEach(group => {
        section.append(makeCollapsibleGroup(group, indexEntries, category, false));
      });
      sections.push(section);
    });
    return sections;
  }

  function makeCollapsibleGroup(group, indexEntries, categoryOverride = "", showGroupFavorite = true) {
    const wrap = document.createElement("section");
    wrap.className = "artist-directory-group song-group is-collapsible";
    wrap.dataset.accent = categoryOverride || group.info.category;

    const id = group.info.id;
    const header = makeGroupHeader(group, indexEntries, state.expandedGroups.has(id), showGroupFavorite);
    const toggle = header.querySelector(".group-toggle");
    const showCards = () => {
      const cards = document.createElement("div");
      cards.className = "cards collapsible-group-cards";
      cards.append(...sortSongs(group.items).map(song => makeSongCard(song, categoryOverride)));
      wrap.append(cards);
    };
    wrap.append(header);
    if (state.expandedGroups.has(id)) showCards();
    toggle.addEventListener("click", () => {
      if (state.expandedGroups.delete(id)) {
        wrap.querySelector(".cards")?.remove();
        syncSongSelection();
      } else {
        state.expandedGroups.add(id);
        showCards();
      }
      toggle.setAttribute("aria-expanded", String(state.expandedGroups.has(id)));
      scheduleIndexActivation();
      persistBrowseState();
    });
    return wrap;
  }

  function groupSongs(items) {
    const byId = new Map();
    items.forEach(song => {
      const info = getGroupInfo(song);
      const id = info.id;
      if (!byId.has(id)) byId.set(id, { info: { ...info }, items: [] });
      const group = byId.get(id);
      group.items.push(song);
      if (!group.info.alias && shouldAppendAlias(group.info.name, info.alias)) {
        group.info.alias = info.alias;
      }
    });

    return [...byId.values()].sort((a, b) => {
      const left = a.info.name;
      const right = b.info.name;
      if (state.sort === "count-desc" && a.items.length !== b.items.length) {
        return b.items.length - a.items.length;
      }
      if (state.sort === "count-asc" && a.items.length !== b.items.length) {
        return a.items.length - b.items.length;
      }
      return collator.compare(left, right) || collator.compare(a.info.alias, b.info.alias);
    });
  }

  function groupFavoriteSongs(items, category) {
    const byId = new Map();
    items.forEach(song => {
      const info = getFavoriteGroupInfo(song, category);
      if (!byId.has(info.id)) byId.set(info.id, { info, items: [] });
      byId.get(info.id).items.push(song);
    });
    return [...byId.values()].sort((a, b) => {
      return b.items.length - a.items.length
        || collator.compare(a.info.name, b.info.name)
        || collator.compare(a.info.alias, b.info.alias);
    });
  }

  function getGroupInfo(song, categoryOverride = "") {
    const category = categoryOverride || song.category;
    if (!groupInfoCache.has(song)) groupInfoCache.set(song, new Map());
    const groups = groupInfoCache.get(song);
    if (!groups.has(category)) groups.set(category, buildGroupInfo(song, category));
    return groups.get(category);
  }

  function buildGroupInfo(song, category) {
    let name = "";
    let alias = "";
    let type = "아티스트";
    const manualGroup = getManualGroup(song);
    const categoryGroup = category === "J-POP"
      ? String(song.jpopGroup || manualGroup).trim()
      : manualGroup;

    if (category === "보카로") {
      name = manualGroup || song.tag || song.artist || "기타 프로듀서";
      alias = manualGroup
        ? getKnownAlias(name)
        : shouldAppendAlias(name, song.tagKo) ? song.tagKo : getKnownAlias(name);
      type = "프로듀서";
    } else if (category === "애니메이션" && categoryGroup) {
      name = categoryGroup;
      alias = getKnownAlias(name);
      type = "작품";
    } else if (categoryGroup) {
      name = categoryGroup;
      alias = getKnownAlias(name);
    } else {
      name = song.artist || "아티스트 미상";
      alias = getKnownAlias(name);
    }

    const canonicalName = alias || name;
    return {
      id: `${type}:${normalizeIdentity(canonicalName)}`,
      name,
      alias: shouldAppendAlias(name, alias) ? alias : "",
      type,
      category
    };
  }

  function getFavoriteGroupInfo(song, category) {
    if (category === "보카로") return getGroupInfo(song, category);
    const manualGroup = getManualGroup(song);
    const name = category === "J-POP"
      ? String(song.jpopGroup || manualGroup || song.artist || "아티스트 미상").trim()
      : String(song.artist || "아티스트 미상").trim();
    const alias = getKnownAlias(name) || getPrimaryArtistAlias(song);
    const canonicalName = alias || name;
    return {
      id: `favorite:${category}:${normalizeIdentity(canonicalName)}`,
      name,
      alias: shouldAppendAlias(name, alias) ? alias : "",
      type: "아티스트",
      category
    };
  }

  function getAlsoCategories(song) {
    const values = Array.isArray(song.alsoCategories) ? song.alsoCategories : [];
    return values.filter(category => categories.includes(category) && category !== song.category);
  }

  function hasCategory(song, category) {
    return song.category === category || getAlsoCategories(song).includes(category);
  }

  function getGroupIds(song) {
    if (!groupIdsCache.has(song)) {
      groupIdsCache.set(song, [...new Set([song.category, ...getAlsoCategories(song)]
        .map(category => getGroupInfo(song, category).id))]);
    }
    return groupIdsCache.get(song);
  }

  function getManualGroup(song) {
    const value = String(song.group || "").trim();
    return value && value !== song.category ? value : "";
  }

  function makeGroupHeader(group, indexEntries, expanded, showGroupFavorite) {
    const header = document.createElement("div");
    header.className = "group-title-wrap";
    header.id = nextSectionId("group");

    const heading = document.createElement(state.view === "favorites" ? "h3" : "h2");
    heading.className = "group-title";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "group-toggle";
    toggle.dataset.groupId = group.info.id;
    toggle.setAttribute("aria-expanded", String(expanded));
    toggle.innerHTML = `
      <span class="group-heading-text">${escapeHtml(formatGroupName(group.info))}<small>${group.items.length}곡 수록</small></span>
      <span class="group-chevron" aria-hidden="true">⌄</span>
    `;

    heading.append(toggle);
    header.append(heading);
    if (showGroupFavorite) {
      const favorite = document.createElement("button");
      favorite.type = "button";
      favorite.className = "group-favorite";
      favorite.dataset.groupId = group.info.id;
      favorite.setAttribute("aria-label", `${formatGroupName(group.info)} 전곡 즐겨찾기`);
      favorite.setAttribute("aria-pressed", String(state.artistFavorites.has(group.info.id)));
      favorite.append(favoriteIcon.cloneNode(true));
      favorite.classList.add("is-directory");
      header.append(favorite);
    }
    indexEntries.push({
      id: header.id,
      label: group.info.name,
      search: [
        formatGroupName(group.info),
        ...getSearchAliases(group.info.name)
      ].join(" "),
      level: "group",
      category: group.info.category
    });
    return header;
  }

  function formatGroupName(info) {
    return info.alias ? `${info.name} · ${info.alias}` : info.name;
  }

  function closeSongDetails() {
    const trigger = document.querySelector('.song-select[aria-expanded="true"]');
    selectedNumber = null;
    syncSongSelection();
    trigger?.focus({ preventScroll: true });
  }

  function syncSongSelection() {
    const list = state.view === "favorites" ? els.favoriteSongList : els.songList;
    const selected = selectedNumber && list.querySelector(`[data-song="${selectedNumber}"]`);
    document.querySelectorAll(".song-card.is-selected").forEach(card => {
      if (card === selected) return;
      card.classList.remove("is-selected");
      const trigger = card.querySelector(".song-select");
      trigger.setAttribute("aria-expanded", "false");
      trigger.removeAttribute("aria-controls");
      card.querySelector(".song-expanded")?.remove();
    });
    document.getElementById("navHome").setAttribute("aria-current", state.view === "main" ? "page" : "false");
    document.getElementById("navFavorites").setAttribute("aria-current", state.view === "favorites" ? "page" : "false");
    if (!selected) {
      selectedNumber = null;
      return;
    }
    if (selected.classList.contains("is-selected")) return;
    selected.classList.add("is-selected");
    const trigger = selected.querySelector(".song-select");
    trigger.setAttribute("aria-expanded", "true");
    trigger.setAttribute("aria-controls", "songDetails");
    selected.append(makeSongDetails(songsByNumber.get(selectedNumber)));
  }

  function makeSongCard(song, categoryOverride = "") {
    const card = document.createElement("article");
    card.className = "song-card";
    card.dataset.accent = categoryOverride || song.category;
    card.dataset.song = String(song.number);

    const number = document.createElement("button");
    number.type = "button";
    number.className = "song-number";
    number.dataset.number = song.number;
    number.title = "TJ 번호 복사";
    number.setAttribute("aria-label", `${song.number} 복사`);
    number.textContent = song.number;

    const body = document.createElement("div");
    body.className = "song-body";
    const updateBadge = state.view === "main" && state.category === "업데이트" && song.updateType
      ? `<span class="update-kind-badge" data-kind="${song.updateType === "modified" ? "modified" : "new"}">${song.updateType === "modified" ? "수정" : "신규"}</span>`
      : "";
    const select = document.createElement("button");
    select.type = "button";
    select.className = "song-select";
    select.dataset.number = String(song.number);
    select.setAttribute("aria-expanded", "false");
    const originalTitle = String(song.titleOriginal || "").trim();
    const showOriginal = originalTitle
      && originalTitle.normalize("NFKC") !== String(song.titleKo || "").trim().normalize("NFKC");
    select.innerHTML = `
      <span class="song-title-row">
        <span class="song-title">${highlightSearchText(song.titleKo)}</span>
        ${updateBadge}
      </span>
      ${showOriginal ? `<span class="song-title-original">${highlightSearchText(originalTitle)}</span>` : ""}
      <span class="song-artist">${highlightSearchText(song.artist)}</span>
      <span class="visually-hidden">상세정보</span>
    `;
    body.append(select);
    const favorite = document.createElement("button");
    favorite.type = "button";
    favorite.className = "favorite";
    favorite.dataset.number = song.number;
    const pressed = isSongFavorite(song);
    favorite.setAttribute("aria-label", `${song.titleKo} 즐겨찾기`);
    favorite.setAttribute("aria-pressed", String(pressed));
    favorite.append(favoriteIcon.cloneNode(true));

    card.append(body, number, favorite);
    return card;
  }

  function makeSongDetails(song) {
    const expanded = document.createElement("div");
    expanded.className = "song-expanded";
    expanded.id = "songDetails";
    expanded.setAttribute("role", "group");
    expanded.setAttribute("aria-label", "곡 정보와 선곡");
    const reading = titleReading(song);
    if (reading) expanded.append(element("p", "reading", "발음  " + reading));
    const actions = element("div", "song-actions");
    actions.append(queueButton(song), action("번호 확대", () => showNumber(song)),
      action("폴더", () => editFolders(song)), action("공유", () => shareSong(song)));
    expanded.append(actions);
    const chipRow = document.createElement("div");
    chipRow.className = "song-tags";
    const chips = getVisibleChips(song);
    chips.forEach((label, index) => {
      const chipEl = document.createElement("button");
      chipEl.type = "button";
      chipEl.className = "song-tag";
      if (index >= 3) {
        chipEl.classList.add("is-extra");
        chipEl.hidden = true;
      }
      chipEl.dataset.searchQuery = label;
      chipEl.setAttribute("aria-label", `${label} 검색`);
      chipEl.textContent = label;
      chipRow.append(chipEl);
    });
    if (chips.length > 3) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "song-tag song-tag-more";
      more.dataset.extraCount = String(chips.length - 3);
      more.setAttribute("aria-expanded", "false");
      more.setAttribute("aria-label", `+${chips.length - 3} 태그 더 보기`);
      more.textContent = `+${chips.length - 3}`;
      chipRow.append(more);
    }
    const close = document.createElement("button");
    close.className = "detail-close";
    close.type = "button";
    close.setAttribute("aria-label", "곡 정보 접기");
    close.textContent = "접기";
    expanded.append(chipRow, close);
    return expanded;
  }

  function sortSongs(items) {
    return [...items].sort((a, b) => {
      return collator.compare(a.titleKo, b.titleKo) || Number(a.number) - Number(b.number);
    });
  }

  function sortFlatSongs(items, categoryOverride = "") {
    return [...items].sort((a, b) => {
      if (state.sort === "newest") {
        const dateOrder = String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
        if (dateOrder) return dateOrder;
      }
      if (state.sort === "artist" || state.sort === "newest") {
        const leftGroup = getGroupInfo(a, categoryOverride || a.category);
        const rightGroup = getGroupInfo(b, categoryOverride || b.category);
        const groupOrder = collator.compare(leftGroup.name, rightGroup.name)
          || collator.compare(leftGroup.alias, rightGroup.alias);
        if (groupOrder) return groupOrder;
        const artistOrder = collator.compare(a.artist, b.artist);
        if (artistOrder) return artistOrder;
      }
      return collator.compare(a.titleKo, b.titleKo) || Number(a.number) - Number(b.number);
    });
  }

  function countByCategory(items) {
    return items.reduce((acc, song) => {
      [song.category, ...getAlsoCategories(song)].forEach(category => {
        acc[category] = (acc[category] || 0) + 1;
      });
      return acc;
    }, {});
  }

  function toggleSongFavorite(number) {
    const song = songsByNumber.get(number);
    if (!song) return;
    syncStoredFavorites();
    const previous = captureFavorites();
    const removing = isSongFavorite(song);
    const inGroup = getGroupIds(song).some(id => state.artistFavorites.has(id));
    if (removing) {
      state.favorites.delete(number);
      if (inGroup) state.favoriteExclusions.add(number);
    } else {
      state.favoriteExclusions.delete(number);
      if (!inGroup) state.favorites.add(number);
    }
    saveFavoriteChanges(previous);
    if (removing) offerFavoriteUndo(previous, "즐겨찾기에서 제외했어요.");
    else showHekiToast("즐겨찾기에 담았어", "favorite");
  }

  function toggleGroupFavorite(groupId) {
    syncStoredFavorites();
    const previous = captureFavorites();
    const removing = state.artistFavorites.delete(groupId);
    if (!removing) state.artistFavorites.add(groupId);
    for (const number of state.favoriteExclusions) {
      const song = songsByNumber.get(number);
      if (!song) continue;
      const groups = getGroupIds(song);
      if (!groups.includes(groupId)) continue;
      if (!removing || !groups.some(id => state.artistFavorites.has(id))) {
        state.favoriteExclusions.delete(number);
      }
    }
    saveFavoriteChanges(previous);
    if (removing) offerFavoriteUndo(previous, "그룹 즐겨찾기를 해제했어요.");
    else showHekiToast("아티스트의 곡들을 담았어", "favorite");
  }

  function captureFavorites() {
    return {
      favorites: new Set(state.favorites),
      artistFavorites: new Set(state.artistFavorites),
      favoriteExclusions: new Set(state.favoriteExclusions),
      folderItems: new Set(state.folderItems)
    };
  }

  function applySetChanges(target, before, after) {
    for (const id of before) if (!after.has(id)) target.delete(id);
    for (const id of after) if (!before.has(id)) target.add(id);
  }

  function offerFavoriteUndo(previous, message) {
    const after = captureFavorites();
    showToast(message, () => {
      syncStoredFavorites();
      // Only reverse this action. Another tab may have added unrelated favorites.
      const current = captureFavorites();
      for (const field of Object.keys(favoriteKeys)) {
        applySetChanges(state[field], after[field], previous[field]);
      }
      saveFavoriteChanges(current);
      renderCurrentView();
      showToast("즐겨찾기를 되돌렸어요.");
    });
  }

  function isSongFavorite(song) {
    return state.favorites.has(song.number) || (state.artistFavorites.size > 0
      && !state.favoriteExclusions.has(song.number)
      && getGroupIds(song).some(groupId => state.artistFavorites.has(groupId)));
  }

  function bumpFavorite(selector) {
    requestAnimationFrame(() => {
      const visibleRoot = state.view === "favorites" ? els.favoritesView : els.mainApp;
      const button = visibleRoot.querySelector(`.favorite${selector}, .group-favorite${selector}`);
      if (!button) return;
      button.classList.add("is-bumped");
      setTimeout(() => button.classList.remove("is-bumped"), 420);
    });
  }

  async function copyText(number) {
    let copied = false;
    try {
      await navigator.clipboard.writeText(number);
      copied = true;
    } catch {
      const active = document.activeElement;
      const input = document.createElement("textarea");
      input.className = "clipboard-buffer";
      input.value = number;
      input.readOnly = true;
      ([...document.querySelectorAll("dialog[open]")].pop() || document.body).append(input);
      input.focus({ preventScroll: true });
      input.select();
      input.setSelectionRange(0, number.length);
      try {
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      } finally {
        input.remove();
        active?.focus({ preventScroll: true });
        syncEditingState();
      }
    }
    return copied;
  }

  async function copyNumber(number) {
    rememberSong(number);
    if (!await copyText(number)) return notify("복사할 수 없어요. TJ " + number);
    document.querySelectorAll(".just-copied").forEach(el => el.classList.remove("just-copied"));
    const buttons = document.querySelectorAll('.song-number[data-number="' + number + '"]');
    buttons.forEach(el => el.classList.add("just-copied"));
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => buttons.forEach(el => el.classList.remove("just-copied")), 2400);
    notify(number + " · " + songsByNumber.get(number).titleKo + " 복사 완료");
  }

  function exportFavorites() {
    syncStoredFavorites();
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      favorites: [...state.favorites].sort(collator.compare),
      artistFavorites: [...state.artistFavorites].sort(collator.compare),
      favoriteExclusions: [...state.favoriteExclusions].sort(collator.compare),
      folders: [...folderMap()].map(([name, ids]) => ({ name, numbers: [...ids] }))
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const date = payload.exportedAt.slice(0, 10).replace(/-/g, "");
    link.href = url;
    link.download = `flylist-favorites-${date}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("즐겨찾기 백업을 저장했어요.");
  }

  async function importFavorites(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 1024 * 1024) {
      showToast("1MB 이하의 백업 파일만 불러올 수 있어요.");
      return;
    }

    try {
      const payload = JSON.parse(await readFileText(file));
      if (!isFavoritesBackup(payload)) throw new Error("Invalid favorites backup");
      const importedFavorites = new Set(getStringArray(payload.favorites).filter(number => songsByNumber.has(number)));
      const validGroups = new Set(songs.flatMap(getGroupIds));
      const importedArtists = new Set(getStringArray(payload.artistFavorites)
        .map(migrateGroupId).filter(id => validGroups.has(id)));
      const importedExclusions = new Set(getStringArray(payload.favoriteExclusions));
      if (!importedFavorites.size && !importedArtists.size && !payload.folders?.length) {
        showToast("현재 곡 목록과 일치하는 즐겨찾기가 없어요.");
        return;
      }

      syncStoredFavorites();
      const previous = captureFavorites();
      // Merge the two visible song sets, not their exclusion lists.
      for (const song of songs) {
        const number = song.number;
        const inGroup = getGroupIds(song).some(id => importedArtists.has(id));
        if (importedFavorites.has(number)) state.favorites.add(number);
        if (importedFavorites.has(number) || (inGroup && !importedExclusions.has(number))) {
          state.favoriteExclusions.delete(number);
        } else if (inGroup && !isSongFavorite(song)) {
          state.favoriteExclusions.add(number);
        }
      }
      importedArtists.forEach(id => state.artistFavorites.add(id));
      for (const folder of payload.folders || []) {
        state.folderItems.add(folderKey(folder.name));
        for (const id of folder.numbers) {
          const song = songsByNumber.get(id);
          if (song && isSongFavorite(song)) state.folderItems.add(folderKey(folder.name, id));
        }
      }
      if (!saveFavoriteChanges(previous)) {
        showToast("이미 저장된 즐겨찾기예요.");
        return;
      }
      renderCurrentView();
      offerFavoriteUndo(previous, "기존 즐겨찾기와 백업을 합쳤어요.");
    } catch {
      showToast("Flylist 즐겨찾기 백업 파일을 확인해 주세요.");
    }
  }

  function isFavoritesBackup(payload) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return false;
    if (payload.version !== undefined && payload.version !== 1) return false;
    if (payload.folders !== undefined && (!Array.isArray(payload.folders) || !payload.folders.every(folder =>
      validFolderName(folder?.name) && Array.isArray(folder.numbers)
      && folder.numbers.every(id => typeof id === "string" && /^\d+$/.test(id))))) return false;
    const fields = ["favorites", "artistFavorites", "favoriteExclusions"];
    return fields.every(key => {
      const values = payload[key];
      if (values === undefined) return true;
      return Array.isArray(values) && values.length <= 10000
        && values.every(value => typeof value === "string"
          && value.length > 0 && value.length <= 512);
    });
  }

  function getStringArray(value) {
    return Array.isArray(value)
      ? value.filter(item => typeof item === "string" && item.trim())
      : [];
  }

  function readFileText(file) {
    if (typeof file.text === "function") return file.text();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener("load", () => resolve(String(reader.result || "")), { once: true });
      reader.addEventListener("error", () => reject(reader.error), { once: true });
      reader.readAsText(file);
    });
  }

  function migrateGroupId(id) {
    return id === "프로듀서:honeyworks" ? "프로듀서:허니웍스" : id;
  }

  function loadFavorites(fallback = {}) {
    const result = {};
    for (const [field, key] of Object.entries(favoriteKeys)) {
      try {
        const values = JSON.parse(localStorage.getItem(key) ?? "[]");
        if (!Array.isArray(values)) throw new Error("Invalid saved favorites");
        if (field === "folderItems" && !values.every(validFolderKey)) throw new Error("Invalid folders");
        const ids = getStringArray(values);
        result[field] = new Set(field === "artistFavorites" ? ids.map(migrateGroupId) : ids);
        unreadableFavoriteKeys.delete(key);
      } catch {
        // A failed read must never turn a saved list into an empty one.
        unreadableFavoriteKeys.add(key);
        result[field] = fallback[field] || new Set();
      }
    }
    return result;
  }

  function sameSet(left, right) {
    return left.size === right.size && [...left].every(id => right.has(id));
  }

  function syncStoredFavorites() {
    const stored = loadFavorites(state);
    // Keep local edits after a quota failure, even when another tab changes the list.
    for (const [field, baseline] of pendingFavoriteWrites) {
      if (stored[field] === state[field]) continue;
      pendingFavoriteWrites.set(field, new Set(stored[field]));
      applySetChanges(stored[field], baseline, state[field]);
    }
    if (Object.keys(favoriteKeys).every(field => sameSet(state[field], stored[field]))) return;
    Object.assign(state, stored);
    renderCurrentView();
  }

  function saveFavoriteChanges(previous) {
    for (const key of state.folderItems) {
      const [, id] = JSON.parse(key);
      if (id && songsByNumber.has(id) && !isSongFavorite(songsByNumber.get(id))) state.folderItems.delete(key);
    }
    const retrying = pendingFavoriteWrites.size > 0;
    const changes = Object.keys(favoriteKeys).filter(field => !sameSet(previous[field], state[field]));
    for (const field of changes) {
      if (!pendingFavoriteWrites.has(field)) pendingFavoriteWrites.set(field, previous[field]);
    }
    for (const field of pendingFavoriteWrites.keys()) {
      const key = favoriteKeys[field];
      if (unreadableFavoriteKeys.has(key)) continue;
      try {
        localStorage.setItem(key, JSON.stringify([...state[field]]));
        pendingFavoriteWrites.delete(field);
      } catch {
        // Retry the unsaved fields on the next edit.
      }
    }
    if (!retrying && pendingFavoriteWrites.size) {
      setTimeout(() => showToast("브라우저 저장이 제한되어 있습니다. 즐겨찾기를 백업해 주세요."), 0);
    }
    return changes.length > 0;
  }

  function loadViewMode() {
    try {
      return localStorage.getItem("flylist:view-mode") === "list" ? "list" : "card";
    } catch {
      return "card";
    }
  }

  function loadFavoriteMode() {
    try {
      return localStorage.getItem("flylist:favorite-mode") === "group" ? "group" : "quick";
    } catch {
      return "quick";
    }
  }

  function saveFavoriteMode() {
    try {
      localStorage.setItem("flylist:favorite-mode", state.favoriteMode);
    } catch {
      // Quick view remains the fallback when storage is unavailable.
    }
  }

  function loadRecentSearches() {
    try {
      const values = JSON.parse(localStorage.getItem("flylist:recent-searches") || "[]");
      return Array.isArray(values)
        ? values.map(value => String(value).trim()).filter(Boolean).slice(0, 5)
        : [];
    } catch {
      return [];
    }
  }

  function saveRecentSearches() {
    try {
      localStorage.setItem("flylist:recent-searches", JSON.stringify(state.recentSearches.slice(0, 5)));
    } catch {
      // Search history is optional; searching must work without storage.
    }
  }

  function rememberSearch(value) {
    const query = String(value || "").trim();
    const key = normalize(query);
    if (!key) return;
    state.recentSearches = [
      query,
      ...state.recentSearches.filter(item => normalize(item) !== key)
    ].slice(0, 5);
    saveRecentSearches();
  }

  function removeRecentSearch(value) {
    const key = normalize(value);
    state.recentSearches = state.recentSearches.filter(item => normalize(item) !== key);
    saveRecentSearches();
  }

  function loadBrowseState() {
    try {
      const value = JSON.parse(sessionStorage.getItem("flylist:browse-state") || "{}");
      return value && typeof value === "object" ? value : {};
    } catch {
      return {};
    }
  }

  function persistBrowseState() {
    try {
      sessionStorage.setItem("flylist:browse-state", JSON.stringify({
        category: state.category,
        favoriteCategory: state.favoriteCategory,
        sort: state.sort,
        tabSorts: { ...savedBrowseState.tabSorts, ...tabSorts },
        tabPages: { ...savedPages, ...tabPages },
        query: els.searchInput.value,
        favoriteQuery: els.favoriteSearchInput.value,
        pages: {
          main: { key: pageState.main.key, page: pageState.main.page },
          favorites: { key: pageState.favorites.key, page: pageState.favorites.page }
        },
        expandedGroups: [...state.expandedGroups].slice(-16),
        scrollPositions: state.scrollPositions
      }));
    } catch {
      // Session storage is optional; browsing must keep working without it.
    }
  }

  function isUpdated(song) {
    return Boolean(song.updateType || song.updatedAt || song.updateNote);
  }

  function getVisibleChips(song) {
    if (chipCache.has(song)) return chipCache.get(song);
    const seen = new Set();
    const workTag = song.category === "애니메이션" ? getManualGroup(song) : "";
    const chips = [
      song.category,
      getPrimaryArtistAlias(song),
      workTag,
      ...getCustomTags(song),
      ...getAliases(song)
    ]
      .filter(label => {
        const key = normalize(label);
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    chipCache.set(song, chips);
    return chips;
  }

  function getPrimaryArtistAlias(song) {
    if (artistAliasCache.has(song)) return artistAliasCache.get(song);
    const directAlias = getKnownAlias(song.artist);
    if (directAlias) {
      artistAliasCache.set(song, directAlias);
      return directAlias;
    }
    const artistParts = String(song.artist || "")
      .split(/\s*(?:feat\.?|from|×|\+|&|,|，|\/|／|\(|\)|（|）)\s*/i)
      .map(part => part.trim())
      .filter(Boolean);
    const partAlias = artistParts.map(getKnownAlias).find(Boolean);
    if (partAlias) {
      artistAliasCache.set(song, partAlias);
      return partAlias;
    }
    const tag = String(song.tag || "").trim();
    if (song.category !== "보카로" && /[가-힣]/.test(tag) && normalize(tag) !== normalize(song.artist)) {
      artistAliasCache.set(song, tag);
      return tag;
    }
    const groupAlias = getKnownAlias(song.jpopGroup || song.group);
    artistAliasCache.set(song, groupAlias);
    return groupAlias;
  }

  function getCustomTags(song) {
    const values = Array.isArray(song.tags)
      ? song.tags
      : String(song.tags || "").split(",");
    return values.map(tag => String(tag).trim()).filter(Boolean);
  }

  function getAliases(song) {
    const seen = new Set();
    return getAliasCandidates(song)
      .filter(alias => shouldShowAlias(song, alias))
      .filter(alias => {
        const key = normalize(alias);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 4);
  }

  function getAliasCandidates(song) {
    const artistParts = String(song.artist || "")
      .split(/\s*(?:feat\.?|from|×|\+|&|,|，|\/|／|\(|\)|（|）)\s*/i)
      .map(part => part.trim())
      .filter(Boolean);
    const tagAlias = shouldAppendAlias(song.tag, song.tagKo) ? song.tagKo : getKnownAlias(song.tag);

    return [
      getKnownAlias(song.artist),
      tagAlias,
      getKnownAlias(song.group),
      ...artistParts.map(getKnownAlias)
    ].filter(Boolean);
  }

  function shouldShowAlias(song, alias) {
    const normalizedAlias = normalize(alias);
    const group = getGroupInfo(song);
    return normalizedAlias
      && normalizedAlias !== normalize(song.artist)
      && normalizedAlias !== normalize(group.name)
      && normalizedAlias !== normalize(group.alias);
  }

  function shouldAppendAlias(name, alias) {
    return alias && normalizeIdentity(name) !== normalizeIdentity(alias);
  }

  function getKnownAlias(value) {
    return normalizedAliasMap.get(normalizeIdentity(value)) || "";
  }

  function getSearchAliases(value) {
    const identity = normalizeIdentity(value);
    return [...new Set([
      getKnownAlias(value),
      ...(normalizedSearchAliasMap.get(identity) || [])
    ].filter(Boolean))];
  }

  function getSearchAliasCandidates(song) {
    const values = [song.artist, song.tag, song.group, song.jpopGroup];
    const artistParts = String(song.artist || "")
      .split(/\s*(?:feat\.?|from|×|\+|&|,|，|\/|／|\(|\)|（|）)\s*/i)
      .map(part => part.trim())
      .filter(Boolean);
    return [...new Set(
      [...values, ...artistParts].flatMap(getSearchAliases).filter(Boolean)
    )];
  }

  function normalizeIdentity(value) {
    return String(value || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "");
  }

  function getSearchFields(song) {
    if (searchFieldCache.has(song)) return searchFieldCache.get(song);
    const fields = {
      number: normalize(song.number),
      categories: [song.category, ...getAlsoCategories(song)].map(normalize),
      titles: [song.titleKo, song.titleOriginal].map(normalize).filter(Boolean),
      artists: [song.artist].map(normalize).filter(Boolean),
      aliases: [...getAliasCandidates(song), ...getSearchAliasCandidates(song)].map(normalize).filter(Boolean),
      groups: [song.group, song.jpopGroup, song.tag, song.tagKo].map(normalize).filter(Boolean),
      tags: getCustomTags(song).map(normalize).filter(Boolean)
    };
    const readings = window.FLYLIST_READINGS?.[song.number];
    fields.readings = Array.isArray(readings) ? readings.map(normalize).filter(Boolean) : [];
    fields.readingInitials = fields.readings.filter(value => /[가-힣]/.test(value)).map(initials);
    fields.kana = [...fields.titles, ...fields.readings].filter(value => /[ァ-ヶ]/.test(value))
      .map(value => value.replace(/[ァ-ヶ]/g, char => String.fromCharCode(char.charCodeAt(0) - 96)));
    fields.titleInitials = fields.titles.map(initials);
    fields.otherInitials = [...fields.artists, ...fields.aliases, ...fields.groups, ...fields.tags].map(initials);
    searchFieldCache.set(song, fields);
    return fields;
  }

  function initials(value) {
    // NFKC converts typed consonants to leading jamo, starting at U+1100.
    return value.replace(/[가-힣]/g, char =>
      String.fromCharCode(0x1100 + Math.floor((char.charCodeAt(0) - 0xac00) / 588)));
  }

  function prepareSearch(value) {
    // Share work between autocomplete, the result list and highlighting for one query.
    const raw = value.trim();
    if (cachedSearch?.raw === raw) return cachedSearch;
    const terms = raw.split(/\s+/);
    cachedSearch = {
      raw,
      query: normalize(raw),
      terms: terms.length > 1 && terms.length <= 12 ? terms.map(normalize).filter(Boolean) : [],
      scores: new Map()
    };
    return cachedSearch;
  }

  function scoreSong(song, search) {
    const { scores } = search;
    if (!scores.has(song)) scores.set(song, calculateSongScore(song, search));
    return scores.get(song);
  }

  function calculateSongScore(song, { query, terms }) {
    const direct = scoreTerm(song, query);
    if (direct || !terms.length) return direct;
    let sum = 0;
    for (const term of terms) {
      const score = scoreTerm(song, term);
      if (!score) return 0;
      sum += score;
    }
    return sum / terms.length * 0.72;
  }

  function scoreTerm(song, query) {
    if (!query) return 0;
    const fields = getSearchFields(song);
    if (fields.number === query) return 1400;
    if (/^[ᄀ-ᄒ]+$/.test(query)) {
      return Math.max(scoreSearchValues(fields.titleInitials, query, 1100, 840, 600),
        query.length > 1 ? scoreSearchValues(fields.readingInitials, query, 960, 690, 380) : 0,
        scoreSearchValues(fields.otherInitials, query, 800, 650, 420));
    }
    let score = fields.number.startsWith(query) ? 900 : fields.number.includes(query) ? 200 : 0;
    score = Math.max(score, scoreSearchValues(fields.titles, query, 1200, 1000, 760));
    score = Math.max(score, scoreSearchValues(fields.artists, query, 920, 760, 560));
    score = Math.max(score, scoreSearchValues(fields.aliases, query, 880, 720, 520));
    score = Math.max(score, scoreSearchValues(fields.groups, query, 820, 680, 480));
    score = Math.max(score, scoreSearchValues(fields.tags, query, 780, 640, 440));
    if (query.length >= 2 || /[ぁ-ヿ]/.test(query)) {
      score = Math.max(score, scoreSearchValues(fields.readings, query, 1080, 710, query.length >= 3 ? 400 : 0));
      if (/[ぁ-ゖ]/.test(query)) score = Math.max(score, scoreSearchValues(fields.kana, query, 1080, 710, 400));
    }
    return score || (fields.categories.some(category => category.includes(query)) ? 200 : 0);
  }

  function scoreSearchValues(values, query, exactScore, prefixScore, containsScore) {
    return values.reduce((score, value) => {
      if (value === query) return Math.max(score, exactScore);
      if (value.startsWith(query)) return Math.max(score, prefixScore);
      if (value.includes(query)) return Math.max(score, containsScore);
      return score;
    }, 0);
  }

  function buildSuggestionIndex() {
    const entries = songs.map(song => ({
      type: "song",
      label: song.titleKo,
      value: song.titleKo,
      meta: `곡 · ${song.number} · ${song.artist}`,
      song
    }));
    const entities = new Map();

    const addEntity = (name, alias, type) => {
      const cleanName = String(name || "").trim();
      const cleanAlias = String(alias || "").trim();
      if (!cleanName) return;
      const value = cleanAlias || cleanName;
      const key = `${type}:${normalizeIdentity(value)}`;
      if (entities.has(key)) return;
      const label = cleanAlias && shouldAppendAlias(cleanName, cleanAlias)
        ? `${cleanName} · ${cleanAlias}`
        : cleanName;
      const keywords = [cleanName, cleanAlias, ...getSearchAliases(cleanName)]
        .map(normalize)
        .filter(Boolean);
      entities.set(key, {
        type: "entity",
        label,
        value,
        meta: type,
        keywords
      });
    };

    songs.forEach(song => {
      addEntity(song.artist, getKnownAlias(song.artist), "아티스트");
      [song.category, ...getAlsoCategories(song)].forEach(category => {
        const info = getGroupInfo(song, category);
        addEntity(info.name, info.alias, info.type);
      });
    });
    return [...entries, ...entities.values()];
  }

  function isOneEditAway(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
    return a.slice(i + Number(a.length > b.length)) === b.slice(i + Number(b.length > a.length));
  }

  function getSearchSuggestions(value) {
    const search = prepareSearch(value);
    const { query } = search;
    if (!query) return [];
    const index = suggestionIndex || (suggestionIndex = buildSuggestionIndex());
    const matches = index
      .map(entry => {
        let score = entry.song ? scoreSong(entry.song, search) : 0;
        if (!entry.song) {
          score = scoreSearchValues(entry.keywords, query, 1150, 900, 700);
        }
        return { entry, score };
      })
      .filter(result => result.score > 0)
      .sort((a, b) => b.score - a.score
        || collator.compare(a.entry.label, b.entry.label)
        || collator.compare(a.entry.meta, b.entry.meta))
      .slice(0, 6)
      .map(result => result.entry);
    if (matches.length || query.length < 3 || query.length > 48 || /^\d+$/.test(query)) return matches;
    return index.filter(entry => {
      const values = entry.song ? getSearchFields(entry.song).titles : entry.keywords;
      return values.some(word => isOneEditAway(query, word));
    }).slice(0, 4).map(entry => ({ ...entry, meta: "비슷한 검색어 · " + entry.meta }));
  }

  function makeIndexButton(entry, index) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `section-index-item is-${entry.level}`;
    button.dataset.target = index;
    button.dataset.search = entry.search || entry.label;
    if (entry.category) button.dataset.accent = entry.category;
    button.setAttribute("aria-current", String(entry.current));
    button.textContent = entry.label;
    button.dataset.initial = entry.initial;
    button.append(element("small", "", entry.page + "p"));
    return button;
  }

  function activateIndex(entries) {
    state.activeIndexEntries = entries;
    activeIndexId = "";
    if (!entries.length) {
      syncIndexButtonLabel();
      return;
    }
    syncActiveIndexFromScroll();
  }

  function scheduleIndexActivation() {
    if (indexScrollFrame || !state.activeIndexEntries.length) return;
    indexScrollFrame = requestAnimationFrame(() => {
      indexScrollFrame = 0;
      syncActiveIndexFromScroll();
    });
  }

  function syncActiveIndexFromScroll() {
    const entries = state.activeIndexEntries;
    if (!entries.length) return;
    const readingLine = Math.min(window.innerHeight * .3, 220);
    let current = Math.max(0, entries.findIndex(entry => entry.id === activeIndexId));

    while (current + 1 < entries.length) {
      const next = document.getElementById(entries[current + 1].id);
      if (!next || next.getBoundingClientRect().top > readingLine) break;
      current += 1;
    }
    while (current > 0) {
      const target = document.getElementById(entries[current].id);
      if (target && target.getBoundingClientRect().top <= readingLine) break;
      current -= 1;
    }
    setActiveIndex(entries[current].id);
  }

  function setActiveIndex(id) {
    if (!id || activeIndexId === id) return;
    activeIndexId = id;
    syncIndexButtonLabel(id);
  }

  function syncIndexButtonLabel(id = "") {
    const entry = state.activeIndexEntries.find(item => item.id === id);
    const button = state.view === "favorites" ? els.favoriteIndexButton : els.mainIndexButton;
    button.setAttribute("aria-label", entry ? `빠른 이동 열기 · 현재 ${entry.label}` : "빠른 이동 열기");
  }

  function filterIndexItems(container, value, emptyElement = container.querySelector(".index-filter-empty")) {
    const query = normalize(value);
    let visibleCount = 0;
    container.querySelectorAll(".section-index-item").forEach(button => {
      const visible = (!initialFilter || button.dataset.initial === initialFilter)
        && (!query || button.dataset.search.includes(query));
      button.hidden = !visible;
      if (visible) visibleCount += 1;
    });
    if (emptyElement) emptyElement.hidden = visibleCount > 0;
  }

  function openIndexDrawer(event) {
    if (!els.indexDrawer.hidden) return;
    closeSearchSuggestions();
    indexDrawerTrigger = event?.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    buildDirectory();
    els.indexDrawerFilter.value = "";
    els.indexDrawerEmpty.hidden = true;
    els.indexDrawer.hidden = false;
    drawerScrollY = window.scrollY;
    document.body.style.top = `-${drawerScrollY}px`;
    document.body.classList.add("drawer-open");
    els.mainApp.inert = true;
    els.favoritesView.inert = true;
    document.querySelector(".bottom-nav").inert = true;
    els.topLink.inert = true;
    els.toast.inert = true;
    syncVisualViewport();
    requestAnimationFrame(() => {
      if (els.indexDrawer.hidden) return;
      els.indexDrawerNav.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "center" });
      els.indexDrawer.querySelector(".drawer-close")?.focus({ preventScroll: true });
    });
  }

  function closeIndexDrawer() {
    if (els.indexDrawer.hidden) return;
    els.indexDrawer.hidden = true;
    document.body.classList.remove("drawer-open");
    document.body.style.top = "";
    els.mainApp.inert = false;
    els.favoritesView.inert = false;
    document.querySelector(".bottom-nav").inert = false;
    els.topLink.inert = false;
    els.toast.inert = false;
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, drawerScrollY ?? window.scrollY);
    root.style.scrollBehavior = previousBehavior;
    drawerScrollY = null;
    indexDrawerTrigger?.focus({ preventScroll: true });
    indexDrawerTrigger = null;
  }

  function handleDrawerKeydown(event) {
    if (els.indexDrawer.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeIndexDrawer();
    } else if (event.key === "Tab") {
      const focusable = [...els.indexDrawer.querySelectorAll(".index-drawer-panel button, .index-drawer-panel input")]
        .filter(element => !element.disabled && element.getClientRects().length);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !els.indexDrawer.contains(document.activeElement))) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  }

  function syncEditingState() {
    document.body.classList.toggle("is-editing", Boolean(document.activeElement?.matches("input, textarea")));
  }

  function syncVisualViewport() {
    if (viewportFrame) return;
    viewportFrame = requestAnimationFrame(() => {
      viewportFrame = 0;
      const viewport = window.visualViewport;
      const style = document.documentElement.style;
      const height = `${viewport?.height || window.innerHeight}px`;
      const top = `${viewport?.offsetTop || 0}px`;
      if (style.getPropertyValue("--visual-height") !== height) style.setProperty("--visual-height", height);
      if (style.getPropertyValue("--visual-top") !== top) style.setProperty("--visual-top", top);
    });
  }

  function nextSectionId(prefix) {
    sectionSequence += 1;
    return `${sectionPrefix}-${prefix}-${sectionSequence}`;
  }

  function openFavorites(pushHistory) {
    closeSearchSuggestions();
    if (state.view !== "favorites") saveCurrentScrollPosition();
    if (pushHistory && location.hash !== "#favorites") history.pushState({ view: "favorites", flylistReturn: true }, "", "#favorites");
    state.view = "favorites";
    renderTabs();
    els.mainApp.hidden = true;
    els.favoritesView.hidden = false;
    document.body.classList.add("is-favorites-view");
    renderFavorites();
    restoreCurrentScrollPosition();
    if (pushHistory) els.favoritesBack.focus({ preventScroll: true });
  }

  function showMainView() {
    const returning = state.view !== "main";
    if (returning) saveCurrentScrollPosition();
    state.view = "main";
    renderTabs();
    els.mainApp.hidden = false;
    els.favoritesView.hidden = true;
    els.favoriteManage.open = false;
    document.body.classList.remove("is-favorites-view");
    renderMain();
    restoreCurrentScrollPosition();
    if (returning) els.categoryTabs.querySelector('[aria-selected="true"]').focus({ preventScroll: true });
  }

  function syncViewFromLocation() {
    closeIndexDrawer();
    document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close());
    if (location.hash === "#favorites") openFavorites(false);
    else {
      showMainView();
      const id = /^#song=(\d+)$/.exec(location.hash)?.[1];
      if (id) {
        if (songsByNumber.has(id)) showNumber(songsByNumber.get(id));
        else showToast("이 TJ 번호를 찾지 못했어요.");
      }
    }
  }

  function getCurrentScrollKey() {
    const key = state.view === "favorites"
      ? `favorites:${state.favoriteCategory}:${state.favoriteMode}:page:${pageState.favorites.page}`
      : `main:${state.category}:page:${pageState.main.page}`;
    const query = state.view === "favorites" ? state.favoriteQuery : state.query;
    return query ? key + ":search" : key;
  }

  function setCurrentScrollPosition(value) {
    const top = Number(value);
    state.scrollPositions[getCurrentScrollKey()] = Number.isFinite(top)
      ? Math.max(0, Math.round(top))
      : 0;
    const keys = Object.keys(state.scrollPositions);
    keys.slice(0, Math.max(0, keys.length - 80)).forEach(key => delete state.scrollPositions[key]);
  }

  function saveCurrentScrollPosition() {
    setCurrentScrollPosition(drawerScrollY ?? window.scrollY);
    persistBrowseState();
  }

  function restoreCurrentScrollPosition() {
    const key = getCurrentScrollKey();
    const top = Number(state.scrollPositions[key]) || 0;
    requestAnimationFrame(() => {
      if (key !== getCurrentScrollKey()) return;
      const previousBehavior = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, top);
      document.documentElement.style.scrollBehavior = previousBehavior;
    });
  }

  function normalize(value) {
    return String(value || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\s\u3000·・.\-_/／]+/g, "");
  }

  function cssEscape(value) {
    return window.CSS?.escape ? window.CSS.escape(value) : String(value).replace(/["\\]/g, "\\$&");
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function highlightSearchText(value) {
    const text = String(value || "");
    const query = state.view === "favorites"
      ? state.favoriteQuery ? els.favoriteSearchInput.value.trim() : ""
      : state.query ? els.searchInput.value.trim() : "";
    if (!query) return escapeHtml(text);

    const { query: full, terms } = prepareSearch(query);
    const chars = Array.from(text);
    const offsets = [];
    const compact = chars.map((char, i) => {
      const part = normalize(char);
      for (let j = 0; j < part.length; j++) offsets.push(i);
      return part;
    }).join("");
    const hits = new Set();
    for (const term of compact.includes(full) || !terms.length ? [full] : terms) {
      if (!term) continue;
      const source = /^[ᄀ-ᄒ]+$/.test(term) ? initials(compact) : compact;
      let start = source.indexOf(term);
      while (start >= 0) {
        for (let i = offsets[start]; i <= offsets[start + term.length - 1]; i++) hits.add(i);
        start = source.indexOf(term, start + term.length);
      }
    }
    return chars.map((char, i) => {
      if (!hits.has(i)) return escapeHtml(char);
      const open = hits.has(i - 1) ? "" : '<mark class="search-match">';
      return open + escapeHtml(char) + (hits.has(i + 1) ? "" : "</mark>");
    }).join("");
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function action(label, run, className = "") {
    const button = element("button", className, label);
    button.type = "button";
    button.addEventListener("click", run);
    return button;
  }

  function getPageSize(grouped) {
    return grouped ? 24 : 60;
  }

  // Build on demand using the same order, filters and page size as the list.
  function buildDirectory() {
    const { ordered, grouped, forcedCategory } = state.indexSource;
    const current = state.activeIndexEntries.find(item => item.id === activeIndexId);
    const seen = new Set();
    directory = [];
    const consonants = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
    ordered.forEach((item, i) => {
      const info = grouped ? item.info : getGroupInfo(item, forcedCategory || item.category);
      const key = info.category + ":" + info.id;
      if (seen.has(key)) return;
      seen.add(key);
      const label = formatGroupName(info);
      const first = initials(normalize(info.alias || info.name)).charCodeAt(0) - 0x1100;
      const initial = consonants[first] || (/^[a-z]/i.test(info.name) ? "A-Z" : "기타");
      const search = normalize([label, ...getSearchAliases(info.name)].join(" "));
      directory.push({
        label, initial, search: search + " " + initials(search), level: "group",
        page: Math.floor(i / getPageSize(grouped)) + 1, category: info.category,
        group: grouped ? info.id : "", number: grouped ? "" : item.number,
        current: current?.label === info.name && current?.category === info.category
      });
    });
    initialFilter = "";
    const bar = document.getElementById("initials");
    const available = new Set(directory.map(item => item.initial));
    const buttons = ["", ...consonants, "A-Z", "기타"].filter(key => !key || available.has(key)).map(key => {
      const button = action(key || "전체", () => {
        initialFilter = key;
        buttons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
        filterIndexItems(els.indexDrawerNav, els.indexDrawerFilter.value, els.indexDrawerEmpty);
        els.indexDrawerNav.scrollTop = 0;
      });
      button.setAttribute("aria-pressed", String(!key));
      return button;
    });
    bar.replaceChildren(...buttons);
    bar.scrollLeft = 0;
    els.indexDrawerNav.replaceChildren(...directory.map(makeIndexButton));
    els.indexDrawerNav.scrollTop = 0;
  }

  function goToEntry(entry) {
    if (!entry) return;
    const paging = pageState[state.view];
    if (paging.page !== entry.page) {
      saveCurrentScrollPosition();
      paging.page = entry.page;
      state.view === "main" ? renderMain() : renderFavorites();
    }
    const list = state.view === "main" ? els.songList : els.favoriteSongList;
    const target = entry.group
      ? list.querySelector('.group-toggle[data-group-id="' + cssEscape(entry.group) + '"]')
      : list.querySelector('.song-select[data-number="' + entry.number + '"]');
    if (!target) return;
    target.focus({ preventScroll: true });
    const row = target.closest(".group-title-wrap, .song-card");
    row.scrollIntoView({ block: "start", behavior: "instant" });
    if (row.id) setActiveIndex(row.id);
    saveCurrentScrollPosition();
  }

  function setupLibrary() {
    allMatches.onclick = () => {
      state.category = "전체";
      renderTabs();
      renderMain();
      els.resultSummary.tabIndex = -1;
      els.resultSummary.focus({ preventScroll: true });
    };
    folderFilter.onchange = () => {
      activeFolder = folderFilter.value;
      state.favoriteCategory = "전체";
      renderFavorites();
    };
    document.getElementById("manageFolders").onclick = () => editFolders();
    document.getElementById("resetFavorites").onclick = resetFavorites;
    document.querySelectorAll(".open-library").forEach(button => button.onclick = openLibrary);
    updateQueueButtons();
    window.addEventListener("storage", event => {
      if (!event.key || event.key === queueKey) {
        queue = loadList(queueKey);
        updateQueueButtons();
      }
      if (!event.key || event.key === recentKey) recent = loadList(recentKey);
      if (!event.key || [recentKey, queueKey].includes(event.key)) refreshLibrary();
    });
    if ("serviceWorker" in navigator && window.isSecureContext) {
      const status = document.getElementById("offlineStatus");
      const showStatus = ready => {
        status.hidden = false;
        status.textContent = ready ? (navigator.onLine ? "오프라인 준비됨" : "오프라인") : "오프라인 저장 불가";
      };
      navigator.serviceWorker.register("./sw.js").then(() => navigator.serviceWorker.ready)
        .then(() => {
          showStatus(true);
          window.addEventListener("online", () => showStatus(true));
          window.addEventListener("offline", () => showStatus(true));
        }).catch(() => showStatus(false));
    }
  }

  function panel(title, className = "") {
    const dialog = element("dialog", "fly-panel " + className);
    const head = element("div", "panel-head");
    const close = action("×", () => dialog.close(), "panel-close");
    close.setAttribute("aria-label", "닫기");
    head.append(element("h2", "", title), close);
    const body = element("div", "panel-body");
    const status = element("div", "panel-message");
    status.setAttribute("role", "status");
    dialog.setAttribute("aria-label", title);
    dialog.append(head, body, status);
    document.body.append(dialog);
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.showModal();
    return { dialog, body };
  }

  function notify(message) {
    const status = [...document.querySelectorAll("dialog[open] .panel-message")].pop();
    if (!status) return showToast(message);
    status.textContent = message;
    clearTimeout(status.timer);
    status.timer = setTimeout(() => status.textContent = "", 2800);
  }

  function confirmAction(title, description, label, accept) {
    const { dialog, body } = panel(title, "confirm-dialog");
    const cancel = action("취소", () => dialog.close());
    body.append(element("p", "", description), cancel, action(label, () => {
      dialog.close();
      accept();
    }, "danger"));
    cancel.focus();
  }

  function titleReading(song) {
    const values = window.FLYLIST_READINGS?.[song.number];
    if (!Array.isArray(values) || !/[ぁ-ヿ一-龥]/.test(song.titleOriginal || "")) return "";
    return values.find(value => /^[가-힣\s]+$/.test(value) && normalize(value) !== normalize(song.titleKo)) || "";
  }

  function showNumber(song) {
    rememberSong(song.number);
    const { dialog, body } = panel("TJ 번호", "number-dialog");
    body.append(element("strong", "large-number", song.number), element("h3", "", song.titleKo));
    if (song.titleOriginal && song.titleOriginal !== song.titleKo) body.append(element("p", "", song.titleOriginal));
    if (titleReading(song)) body.append(element("p", "reading", titleReading(song)));
    body.append(element("p", "", song.artist));
    const actions = element("div", "number-actions");
    actions.append(action("번호 복사", () => copyNumber(song.number), "primary"), queueButton(song),
      action("공유", () => shareSong(song)));
    body.append(actions);
    dialog.addEventListener("close", () => {
      if (location.hash === "#song=" + song.number) history.replaceState({}, "", location.pathname + location.search);
    });
  }

  async function shareSong(song) {
    const url = new URL("./", location.href).href + "#song=" + song.number;
    const text = "TJ " + song.number + " · " + song.titleKo + " — " + song.artist;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Flylist", text, url });
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }
    if (await copyText(text + "\n" + url)) notify("곡 정보와 링크를 복사했어요.");
    else {
      const { body } = panel("곡 링크");
      const input = element("input");
      input.value = url;
      input.readOnly = true;
      input.setAttribute("aria-label", "공유 링크");
      body.append(input);
      input.select();
    }
  }

  function loadList(key) {
    try {
      const seen = new Set();
      const list = JSON.parse(localStorage.getItem(key) || "[]");
      return list.filter(item => {
        const id = key === queueKey ? item?.number : item;
        if (!songsByNumber.has(id) || seen.has(id)) return false;
        seen.add(id);
        return true;
      });
    } catch {
      return [];
    }
  }

  function saveList(key, list) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
      return true;
    } catch {
      notify("브라우저 저장이 제한돼 이번 화면에서만 유지돼요.");
      return false;
    }
  }

  function rememberSong(id) {
    recent = [id, ...recent.filter(number => number !== id)].slice(0, 30);
    saveList(recentKey, recent);
  }

  function syncQueueButton(button) {
    const entry = queue.find(item => item.number === button.dataset.queue);
    button.textContent = entry ? (entry.done ? "✓ 부른 곡" : "✓ 담은 곡") : "＋ 오늘 담기";
    button.setAttribute("aria-pressed", String(Boolean(entry)));
    button.title = entry ? "오늘 부를 곡에서 빼기" : "오늘 부를 곡에 추가";
  }

  function updateQueueButtons() {
    const remaining = queue.filter(item => !item.done).length;
    document.querySelectorAll(".open-library small").forEach(counter => {
      counter.textContent = remaining;
      counter.hidden = remaining === 0;
    });
    document.querySelectorAll("[data-queue]").forEach(syncQueueButton);
  }

  function refreshLibrary() {
    document.querySelector(".library-dialog[open]")?.dispatchEvent(new Event("refresh"));
  }

  function saveQueue() {
    updateQueueButtons();
    return saveList(queueKey, queue);
  }

  function queueButton(song) {
    const button = action("", () => {
      const index = queue.findIndex(item => item.number === song.number);
      if (index === -1) queue.push({ number: song.number, done: false });
      else queue.splice(index, 1);
      if (saveQueue()) notify(index < 0 ? "오늘 부를 곡에 담았어요." : "오늘 목록에서 뺐어요.");
      refreshLibrary();
    });
    button.dataset.queue = song.number;
    syncQueueButton(button);
    return button;
  }

  function openLibrary() {
    const { dialog, body } = panel("선곡함", "library-dialog");
    const tabs = element("div", "library-tabs");
    const list = element("div", "library-list");
    body.append(tabs, list);
    let mode = 0;
    let scope = "전체";
    let pick = null;
    let showDone = false;
    ["오늘 부를 곡", "최근 본 곡", "랜덤 선곡"].forEach((label, i) => tabs.append(action(label, () => {
      mode = i;
      list.scrollTop = 0;
      render();
    })));

    function render() {
      [...tabs.children].forEach((button, i) => button.setAttribute("aria-pressed", String(i === mode)));
      const top = list.scrollTop;
      list.replaceChildren();
      if (mode === 0) renderQueue();
      if (mode === 1) renderRecent();
      if (mode === 2) renderRandom();
      list.scrollTop = top;
    }

    function songRow(song) {
      const row = element("div", "library-row");
      row.dataset.track = song.number;
      const name = action(song.titleKo, () => showNumber(song), "track-name");
      name.append(element("small", "", song.artist));
      name.title = "번호 확대";
      const number = action(song.number, () => copyNumber(song.number), "track-number");
      number.title = "TJ 번호 복사";
      row.append(name, number);
      return row;
    }

    function empty(message) {
      const block = element("div", "library-empty");
      block.append(element("p", "", message), action("곡 고르기", () => dialog.close(), "primary"));
      list.append(block);
    }

    function saveAndRender(focusId, selector = ".track-name") {
      saveQueue();
      render();
      const target = list.querySelector('[data-track="' + focusId + '"] ' + selector);
      (target && !target.disabled ? target : tabs.children[mode]).focus({ preventScroll: true });
      target?.closest(".library-row").scrollIntoView({ block: "nearest" });
    }

    function move(source, destination, selector) {
      const current = queue.indexOf(source);
      const to = queue.indexOf(destination);
      if (current < 0 || to < 0 || current === to) return;
      queue.splice(current, 1);
      queue.splice(to, 0, source);
      saveAndRender(source.number, selector);
    }

    function renderQueue() {
      if (!queue.length) return empty("곡 제목을 누르고 ‘오늘 담기’로 첫 곡을 골라 보세요.");
      const pending = queue.filter(item => !item.done);
      const done = queue.filter(item => item.done);
      const tools = element("div", "library-tools");
      tools.append(element("strong", "", "남은 곡 " + pending.length + " · 부른 곡 " + done.length),
        action("목록 비우기", () => confirmAction("오늘 목록 비우기", "부른 곡을 포함해 오늘 목록만 비워요.", "비우기", () => {
          queue = [];
          saveAndRender();
        })));
      list.append(tools);
      const rows = element("div", "queue-rows");
      list.append(rows);
      for (const [i, entry] of pending.entries()) {
        const song = songsByNumber.get(entry.number);
        const row = songRow(song);
        const handle = element("span", "drag-grip", "⠿");
        handle.setAttribute("aria-hidden", "true");
        handle.title = "드래그하여 순서 변경";
        row.prepend(handle);
        const controls = element("div", "track-tools");
        const up = action("↑", () => move(entry, pending[i - 1], ".move-up"), "move-up");
        const down = action("↓", () => move(entry, pending[i + 1], ".move-down"), "move-down");
        up.setAttribute("aria-label", song.titleKo + " 위로");
        down.setAttribute("aria-label", song.titleKo + " 아래로");
        up.disabled = !i;
        down.disabled = i === pending.length - 1;
        const next = pending[i + 1]?.number || pending[i - 1]?.number;
        controls.append(up, down, action("부름 ✓", () => {
          entry.done = true;
          showDone = pending.length === 1;
          saveAndRender(next);
        }, "mark-done"), action("빼기", () => {
          queue.splice(queue.indexOf(entry), 1);
          saveAndRender(next);
        }));
        row.append(controls);
        rows.append(row);
        handle.onpointerdown = event => {
          if (!event.isPrimary || event.button !== 0) return;
          handle.setPointerCapture(event.pointerId);
          row.classList.add("dragging");
          let target;
          handle.onpointermove = e => {
            const rect = list.getBoundingClientRect();
            if (e.clientY < rect.top + 38) list.scrollTop -= 12;
            if (e.clientY > rect.bottom - 38) list.scrollTop += 12;
            target?.classList.remove("drop-target");
            target = document.elementFromPoint(e.clientX, e.clientY)?.closest(".queue-rows .library-row");
            if (target !== row) target?.classList.add("drop-target");
          };
          handle.onlostpointercapture = () => {
            row.classList.remove("dragging");
            target?.classList.remove("drop-target");
            handle.onpointermove = null;
            if (target) move(entry, pending.find(item => item.number === target.dataset.track));
          };
          handle.onpointercancel = () => {
            target?.classList.remove("drop-target");
            target = null;
          };
        };
      }
      if (!done.length) return;
      const fold = action((showDone ? "▾ " : "▸ ") + "부른 곡 " + done.length, () => {
        showDone = !showDone;
        render();
        list.querySelector(".fold-done").focus({ preventScroll: true });
      }, "fold-done");
      fold.setAttribute("aria-expanded", String(showDone));
      list.append(fold);
      if (showDone) done.forEach(entry => {
        const row = songRow(songsByNumber.get(entry.number));
        row.append(action("다시 담기", () => {
          entry.done = false;
          saveAndRender(entry.number);
        }));
        list.append(row);
      });
    }

    function renderRecent() {
      if (!recent.length) return empty("제목을 펼치거나 번호를 복사한 곡이 여기에 표시돼요.");
      const tools = element("div", "library-tools");
      tools.append(element("strong", "", "최근 " + recent.length + "곡"), action("기록 지우기", () =>
        confirmAction("최근 본 곡 지우기", "이 기기의 최근 본 곡 기록만 지워요.", "지우기", () => {
          recent = [];
          saveList(recentKey, recent);
          render();
        })));
      list.append(tools);
      for (const id of recent) {
        const song = songsByNumber.get(id);
        const row = songRow(song);
        row.append(queueButton(song));
        list.append(row);
      }
    }

    function renderRandom() {
      const select = element("select");
      select.setAttribute("aria-label", "랜덤 선곡 범위");
      for (const label of ["전체", ...categories, "즐겨찾기", "오늘 부를 곡"]) select.add(new Option(label, label));
      select.value = scope;
      const result = element("div", "random-pick");
      function draw() {
        const done = new Set(queue.filter(item => item.done).map(item => item.number));
        const source = scope === "즐겨찾기" ? songs.filter(isSongFavorite)
          : scope === "오늘 부를 곡" ? queue.map(item => songsByNumber.get(item.number)) : getCategorySongs(scope);
        const choices = source.filter(song => !done.has(song.number));
        if (!choices.length) {
          result.textContent = "이 범위에서 부를 수 있는 곡이 없어요.";
          return;
        }
        if (!choices.includes(pick)) pick = choices[Math.floor(Math.random() * choices.length)];
        const song = pick;
        const again = action("다시 뽑기", () => {
          const others = choices.filter(item => item !== pick);
          pick = others[Math.floor(Math.random() * others.length)];
          draw();
          result.querySelector(".reroll").focus({ preventScroll: true });
        }, "reroll");
        again.disabled = choices.length < 2;
        result.replaceChildren(element("p", "random-count", "부른 곡 제외 · " + choices.length + "곡"),
          element("h3", "", song.titleKo), element("p", "", song.artist),
          action(song.number, () => copyNumber(song.number), "pick-number"), queueButton(song), again);
      }
      select.onchange = () => { scope = select.value; pick = null; draw(); };
      list.append(select, result);
      draw();
    }
    dialog.addEventListener("refresh", render);
    render();
  }

  // Store individual memberships to preserve unrelated changes during merge and undo.
  function folderKey(name, id = "") {
    return JSON.stringify([name, id]);
  }

  function validFolderName(name) {
    return typeof name === "string" && name.length > 0 && name.length <= 32 && name.trim() === name;
  }

  function validFolderKey(value) {
    if (typeof value !== "string") return false;
    const pair = JSON.parse(value);
    return Array.isArray(pair) && pair.length === 2 && validFolderName(pair[0]) && typeof pair[1] === "string"
      && /^\d*$/.test(pair[1]) && value === folderKey(...pair);
  }

  function folderMap() {
    const map = new Map();
    for (const key of state.folderItems) {
      const [name, id] = JSON.parse(key);
      if (!map.has(name)) map.set(name, new Set());
      if (id) map.get(name).add(id);
    }
    return map;
  }

  function inFavoriteFolder(song) {
    return isSongFavorite(song) && (!activeFolder || state.folderItems.has(folderKey(activeFolder, song.number)));
  }

  function renderFolderFilter() {
    const folders = folderMap();
    if (!folders.has(activeFolder)) activeFolder = "";
    folderFilter.replaceChildren(new Option("모든 폴더", ""));
    folders.forEach((ids, name) => folderFilter.add(new Option(name + " · " + ids.size + "곡", name)));
    folderFilter.value = activeFolder;
    folderFilter.disabled = !folders.size;
  }

  function editFolders(song) {
    syncStoredFavorites();
    const { dialog, body } = panel(song ? "폴더에 담기" : "폴더 관리", "folder-dialog");
    const selected = new Set();
    if (song) {
      body.append(element("strong", "", song.titleKo), element("p", "", "폴더에 담으면 즐겨찾기에도 저장돼요."));
      folderMap().forEach((ids, name) => { if (ids.has(song.number)) selected.add(name); });
    }
    const list = element("div", "folder-list");
    const form = element("div", "folder-form");
    const input = element("input");
    input.placeholder = "새 폴더 이름";
    input.setAttribute("aria-label", "폴더 이름");
    input.maxLength = 32;
    let editing = "";
    const create = action("만들기", () => {
      const name = input.value.trim();
      if (!validFolderName(name)) return notify("폴더 이름을 입력해 주세요.");
      syncStoredFavorites();
      const folders = folderMap();
      if (folders.has(name)) return notify("같은 이름의 폴더가 있어요.");
      const previous = captureFavorites();
      state.folderItems.add(folderKey(name));
      if (editing && folders.has(editing)) {
        state.folderItems.delete(folderKey(editing));
        folders.get(editing).forEach(id => {
          state.folderItems.delete(folderKey(editing, id));
          state.folderItems.add(folderKey(name, id));
        });
        if (activeFolder === editing) activeFolder = name;
      }
      if (song) selected.add(name);
      saveFavoriteChanges(previous);
      renderCurrentView();
      editing = input.value = "";
      create.textContent = "만들기";
      draw();
    });
    input.onkeydown = event => {
      if (event.key === "Enter" && !event.isComposing && event.keyCode !== 229) create.click();
    };
    form.append(input, create);
    function draw() {
      list.replaceChildren();
      for (const [name, ids] of folderMap()) {
        const row = element(song ? "label" : "div", "folder-row");
        const title = element("span", "", name + " · " + ids.size + "곡");
        if (song) {
          const check = element("input");
          check.type = "checkbox";
          check.checked = selected.has(name);
          check.onchange = () => check.checked ? selected.add(name) : selected.delete(name);
          row.append(check, title);
        } else {
          row.append(title, action("이름 변경", () => {
            editing = input.value = name;
            input.select();
            create.textContent = "변경";
          }), action("삭제", () => {
            confirmAction("폴더 삭제", "‘" + name + "’ 폴더만 삭제해요. 곡은 즐겨찾기에 남아요.", "삭제", () => {
              syncStoredFavorites();
              const previous = captureFavorites();
              for (const key of state.folderItems) if (JSON.parse(key)[0] === name) state.folderItems.delete(key);
              saveFavoriteChanges(previous);
              if (editing === name) {
                editing = input.value = "";
                create.textContent = "만들기";
              }
              renderCurrentView();
              draw();
            });
          }, "danger"));
        }
        list.append(row);
      }
    }
    body.append(form, list);
    if (song) body.append(action("선택 저장", () => {
      syncStoredFavorites();
      const previous = captureFavorites();
      let added = false;
      folderMap().forEach((ids, name) => {
        const key = folderKey(name, song.number);
        if (selected.has(name)) {
          state.folderItems.add(key);
          added = true;
        } else state.folderItems.delete(key);
      });
      if (added && !isSongFavorite(song)) {
        state.favoriteExclusions.delete(song.number);
        if (!isSongFavorite(song)) state.favorites.add(song.number);
      }
      dialog.close();
      if (saveFavoriteChanges(previous)) {
        renderCurrentView();
        offerFavoriteUndo(previous, "폴더 선택을 저장했어요.");
      }
    }, "primary"));
    draw();
  }

  function resetFavorites() {
    syncStoredFavorites();
    const previous = captureFavorites();
    const fields = Object.keys(favoriteKeys);
    if (unreadableFavoriteKeys.size) return showToast("저장된 목록을 읽을 수 없어 초기화를 중단했어요.");
    if (!fields.some(field => previous[field].size)) return showToast("초기화할 즐겨찾기가 없어요.");
    const count = songs.filter(isSongFavorite).length;
    confirmAction("즐겨찾기 초기화", "즐겨찾기 " + count + "곡과 아티스트 선택, 제외 기록, 폴더를 모두 지워요. 오늘 목록과 최근 기록은 유지돼요.", "모두 초기화", () => {
      syncStoredFavorites();
      if (unreadableFavoriteKeys.size || fields.some(field => !sameSet(previous[field], state[field]))) {
        showToast("목록이 변경되었어요. 다시 확인해 주세요.");
        return;
      }
      fields.forEach(field => state[field].clear());
      saveFavoriteChanges(previous);
      if (pendingFavoriteWrites.size) {
        const cleared = captureFavorites();
        Object.assign(state, previous);
        saveFavoriteChanges(cleared);
        showToast("저장에 실패해 초기화를 취소했어요.");
        return;
      }
      activeFolder = state.favoriteQuery = els.favoriteSearchInput.value = "";
      state.favoriteCategory = "전체";
      pageState.favorites.page = 1;
      renderFavorites();
      offerFavoriteUndo(previous, "즐겨찾기를 초기화했어요.");
    });
  }

  function showHekiToast(message, kind) {
    showToast(message);
    els.toast.dataset.reaction = kind;
    const face = document.createElement("img");
    face.src = "./assets/heki-smile.webp";
    face.alt = "";
    face.className = "toast-heki";
    face.width = 48;
    face.height = 48;
    const mark = document.createElement("span");
    mark.className = "reaction-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = kind === "favorite" ? "♥" : "✓";
    els.toast.prepend(face);
    els.toast.append(mark);
  }

  function showToast(message, undo) {
    delete els.toast.dataset.reaction;
    const text = document.createElement("span");
    text.textContent = message;
    els.toast.replaceChildren(text);
    if (undo) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "toast-undo";
      button.textContent = "되돌리기";
      button.addEventListener("click", undo, { once: true });
      els.toast.append(button);
    }
    els.toast.classList.add("is-visible");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => els.toast.classList.remove("is-visible"), undo ? 8000 : 2400);
  }
})();
