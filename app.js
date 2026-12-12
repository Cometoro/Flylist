(function () {
  const songs = Array.isArray(window.FLYLIST_SONGS) ? window.FLYLIST_SONGS : [];
  const songsByNumber = new Map(songs.map(song => [song.number, song]));
  const categories = ["보카로", "버츄얼 아티스트", "애니메이션", "J-POP"];
  const categoryLabels = ["전체", "업데이트", "아티스트별", ...categories, "즐겨찾기"];
  const favoriteCategoryLabels = ["전체", ...categories];
  const sortOptions = {
    artist: [["count-desc", "수록곡 많은순"], ["count-asc", "수록곡 적은순"], ["group-name", "가수·작품명순"]],
    update: [["newest", "최신순"], ["artist", "가수순"], ["title", "제목순"]],
    flat: [["artist", "가수순"], ["title", "제목순"]]
  };
  const sortValues = Object.values(sortOptions).flat().map(([value]) => value);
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
    favorites: loadSet("flylist:favorites"),
    artistFavorites: loadSet("flylist:favorite-artists"),
    favoriteExclusions: loadSet("flylist:favorite-exclusions"),
    expandedGroups: new Set(
      Array.isArray(savedBrowseState.expandedGroups)
        ? savedBrowseState.expandedGroups.slice(-16)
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
    viewModeControl: document.querySelector("#viewModeControl"),
    sortSelect: document.querySelector("#sortSelect"),
    resultSummary: document.querySelector("#resultSummary"),
    songList: document.querySelector("#songList"),
    emptyState: document.querySelector("#emptyState"),
    updateSummary: document.querySelector("#updateSummary"),
    sectionIndex: document.querySelector("#sectionIndex"),
    mainIndexButton: document.querySelector("#mainView [data-open-index]"),
    favoritesBack: document.querySelector("#favoritesBack"),
    favoriteCategoryTabs: document.querySelector("#favoriteCategoryTabs"),
    favoriteResultSummary: document.querySelector("#favoriteResultSummary"),
    favoriteSearchForm: document.querySelector("#favoriteSearchForm"),
    favoriteSearchInput: document.querySelector("#favoriteSearchInput"),
    clearFavoriteSearch: document.querySelector("#clearFavoriteSearch"),
    favoriteModeControl: document.querySelector("#favoriteModeControl"),
    favoriteSongList: document.querySelector("#favoriteSongList"),
    favoriteEmptyState: document.querySelector("#favoriteEmptyState"),
    favoriteSectionIndex: document.querySelector("#favoriteSectionIndex"),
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
  const searchTextCache = new WeakMap();
  const searchFieldCache = new WeakMap();
  const chipCache = new WeakMap();
  const artistAliasCache = new WeakMap();
  const groupIdsCache = new WeakMap();
  let sectionSequence = 0;
  let selectedNumber = null;
  const desktopDetails = window.matchMedia("(min-width: 1100px)");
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
  let storageWarningShown = false;
  let suggestionIndex = null;
  const categorySongCache = new Map();
  const pageState = {
    main: restorePageState(savedBrowseState.pages?.main),
    favorites: restorePageState(savedBrowseState.pages?.favorites)
  };
  let visibleSuggestions = [];
  let activeSuggestionIndex = -1;

  init();

  function init() {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    els.searchInput.value = typeof savedBrowseState.query === "string" ? savedBrowseState.query : "";
    els.favoriteSearchInput.value = typeof savedBrowseState.favoriteQuery === "string" ? savedBrowseState.favoriteQuery : "";
    migrateGroupFavoriteIds();
    pruneFavoriteState();
    renderStats();
    renderGuidePicks();
    renderTabs();
    renderFavoriteTabs();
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
      searchTimer = window.setTimeout(renderMain, 100);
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

    els.searchInput.addEventListener("focus", renderSearchSuggestions);
    els.searchInput.addEventListener("keydown", handleSearchKeydown);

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
      setCurrentScrollPosition(0);
      persistBrowseState();
      renderMain();
      restoreCurrentScrollPosition();
    });

    els.viewModeControl.addEventListener("click", event => {
      const button = event.target.closest("[data-view-mode]");
      if (!button || button.dataset.viewMode === state.viewMode) return;
      state.viewMode = button.dataset.viewMode === "list" ? "list" : "card";
      saveViewMode();
      renderMain();
    });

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
      persistBrowseState();
      renderTabs();
      renderMain();
      restoreCurrentScrollPosition();
    });

    els.favoriteCategoryTabs.addEventListener("click", event => {
      const tab = event.target.closest(".favorite-tab");
      if (!tab) return;
      saveCurrentScrollPosition();
      state.favoriteCategory = tab.dataset.category;
      persistBrowseState();
      renderFavoriteTabs();
      renderFavorites();
      restoreCurrentScrollPosition();
    });

    const updateFavoriteSearch = () => {
      state.favoriteQuery = normalize(els.favoriteSearchInput.value);
      window.clearTimeout(favoriteSearchTimer);
      favoriteSearchTimer = window.setTimeout(renderFavorites, 100);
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
      state.favoriteMode = button.dataset.favoriteMode === "group" ? "group" : "quick";
      saveFavoriteMode();
      setCurrentScrollPosition(0);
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

    [els.songList, els.favoriteSongList, document.getElementById("songDetails")].forEach(list => {
      list.addEventListener("click", handleListClick);
    });
    desktopDetails.addEventListener("change", syncSongSelection);
    document.getElementById("navHome").addEventListener("click", () => {
      selectedNumber = null;
      state.category = "전체";
      state.query = "";
      els.searchInput.value = "";
      pageState.main.page = 1;
      state.scrollPositions["main:전체:page:1"] = 0;
      history.replaceState({ view: "main" }, "", `${location.pathname}${location.search}`);
      showMainView();
    });
    document.getElementById("navSearch").addEventListener("click", () => {
      selectedNumber = null;
      syncSongSelection();
      document.getElementById("mobileSearchButton").click();
    });
    document.getElementById("navFavorites").addEventListener("click", () => openFavorites(true));
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && selectedNumber && els.indexDrawer.hidden) {
        selectedNumber = null;
        syncSongSelection();
      }
    });

    document.querySelectorAll("[data-open-index]").forEach(button => {
      button.addEventListener("click", openIndexDrawer);
    });
    document.querySelectorAll("[data-close-index]").forEach(button => {
      button.addEventListener("click", closeIndexDrawer);
    });
    [els.sectionIndex, els.favoriteSectionIndex, els.indexDrawerNav].forEach(index => {
      index.addEventListener("click", event => {
        const button = event.target.closest("[data-target]");
        if (!button) return;
        if (index === els.indexDrawerNav) closeIndexDrawer();
        jumpToSection(button.dataset.target);
      });
    });
    [els.sectionIndex, els.favoriteSectionIndex].forEach(index => {
      index.addEventListener("input", event => {
        if (!event.target.matches(".index-filter")) return;
        filterIndexItems(index, event.target.value);
      });
    });
    els.indexDrawerFilter.addEventListener("input", () => {
      filterIndexItems(els.indexDrawerNav, els.indexDrawerFilter.value, els.indexDrawerEmpty);
    });

    els.exportFavorites.addEventListener("click", exportFavorites);
    els.importFavoritesButton.addEventListener("click", () => els.importFavoritesFile.click());
    els.importFavoritesFile.addEventListener("change", importFavorites);
    els.topLink.addEventListener("click", scrollToPageTop);
    document.querySelector("#mobileSearchButton").addEventListener("click", () => {
      const input = state.view === "favorites" ? els.favoriteSearchInput : els.searchInput;
      input.focus({ preventScroll: true });
      input.select();
      syncEditingState();
      scrollInstantlyTo(input.closest("form"));
    });
    [els.emptyState, els.favoriteEmptyState].forEach(empty => {
      empty.addEventListener("click", event => {
        if (!event.target.closest("[data-reset-filters]")) return;
        if (state.view === "favorites") {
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
    });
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
    const target = state.view === "favorites" ? els.favoriteResultSummary : els.resultSummary;
    requestAnimationFrame(() => scrollInstantlyTo(target));
  }

  function scrollToPageTop(event) {
    event.preventDefault();
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
    const scrollingElement = document.scrollingElement || document.documentElement;
    scrollingElement.scrollTo({ top: 0, left: 0, behavior });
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
      closeSearchSuggestions();
      return;
    }
    if (event.key === "Tab") {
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
    if (!force && document.activeElement !== els.searchInput) return;
    const rawQuery = els.searchInput.value.trim();
    visibleSuggestions = rawQuery
      ? getSearchSuggestions(rawQuery)
      : state.recentSearches.map(value => ({ type: "recent", label: value, value, meta: "최근 검색어" }));
    activeSuggestionIndex = -1;
    els.searchInput.removeAttribute("aria-activedescendant");
    els.searchSuggestionList.replaceChildren(...visibleSuggestions.map((suggestion, index) => {
      const row = document.createElement("div");
      row.className = "search-suggestion-row";

      const option = document.createElement("button");
      option.type = "button";
      option.id = `search-suggestion-${index}`;
      option.className = "search-suggestion-option";
      option.dataset.index = String(index);
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");

      const text = document.createElement("span");
      text.className = "search-suggestion-text";
      const label = document.createElement("strong");
      label.textContent = suggestion.label;
      const meta = document.createElement("small");
      meta.textContent = suggestion.meta;
      text.append(label, meta);
      option.append(text);
      row.append(option);

      if (suggestion.type === "recent") {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "recent-remove";
        remove.dataset.query = suggestion.value;
        remove.setAttribute("aria-label", `${suggestion.value} 최근 검색어 삭제`);
        remove.title = "최근 검색어 삭제";
        remove.textContent = "×";
        row.append(remove);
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
      option.setAttribute("aria-selected", String(active));
      option.classList.toggle("is-active", active);
      if (active) {
        els.searchInput.setAttribute("aria-activedescendant", option.id);
        option.scrollIntoView({ block: "nearest" });
      }
    });
  }

  function selectSuggestion(suggestion) {
    if (suggestion.song && categories.includes(state.category) && !hasCategory(suggestion.song, state.category)) {
      state.category = "전체";
    }
    applySearchQuery(suggestion.value);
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
      const current = selectedNumber;
      selectedNumber = null;
      syncSongSelection();
      const root = state.view === "favorites" ? els.favoriteSongList : els.songList;
      root.querySelector(`.song-select[data-number="${current}"]`)?.focus({ preventScroll: true });
      return;
    }
    const selectButton = event.target.closest(".song-select");
    if (selectButton) {
      selectedNumber = selectedNumber === selectButton.dataset.number ? null : selectButton.dataset.number;
      syncSongSelection();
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
        ? `태그 ${tagOverflow.dataset.extraCount}개 더 보기`
        : "추가 태그 접기");
      tagOverflow.textContent = expanded ? `+${tagOverflow.dataset.extraCount}` : "접기";
      return;
    }

    const searchChip = event.target.closest(".song-tag[data-search-query]");
    if (searchChip) {
      applySearchQuery(searchChip.dataset.searchQuery);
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

    const expandButton = event.target.closest(".group-toggle, .group-expand");
    if (expandButton) {
      const id = expandButton.dataset.groupId;
      state.expandedGroups.has(id) ? state.expandedGroups.delete(id) : state.expandedGroups.add(id);
      persistBrowseState();
      state.view === "favorites" ? renderFavorites() : renderMain();
      return;
    }

    const numberButton = event.target.closest(".song-number");
    if (numberButton) copyNumber(numberButton.dataset.number);
  }

  function renderCurrentView() {
    if (state.view === "favorites") renderFavorites();
    else refreshFavoriteButtons(els.songList);
    refreshFavoriteButtons(document.getElementById("songDetails"));
  }

  function refreshFavoriteButtons(root) {
    root.querySelectorAll(".favorite").forEach(button => {
      const song = songsByNumber.get(button.dataset.number);
      const pressed = song ? isSongFavorite(song) : false;
      button.setAttribute("aria-pressed", String(pressed));
      button.textContent = pressed ? "♥" : "♡";
    });
    root.querySelectorAll(".group-favorite").forEach(button => {
      const pressed = state.artistFavorites.has(button.dataset.groupId);
      button.setAttribute("aria-pressed", String(pressed));
      button.textContent = pressed ? "♥" : "♡";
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
    revealSelectedTab(els.categoryTabs);
  }

  function renderFavoriteTabs() {
    const favoriteSongs = songs.filter(isSongFavorite);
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
    revealSelectedTab(els.favoriteCategoryTabs);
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
    const context = state.category === "아티스트별"
      ? "artist"
      : state.category === "업데이트" ? "update" : "flat";
    const options = sortOptions[context];
    const validValues = options.map(([value]) => value);
    if (!validValues.includes(state.sort)) {
      state.sort = options[0][0];
      persistBrowseState();
    }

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

    const groupedView = state.category === "아티스트별";
    els.viewModeControl.hidden = groupedView;
    els.mainIndexButton.hidden = Boolean(state.query);
    els.viewModeControl.querySelectorAll("[data-view-mode]").forEach(button => {
      const selected = button.dataset.viewMode === state.viewMode;
      button.setAttribute("aria-pressed", String(selected));
    });
  }

  function paginate(items, view, key, grouped) {
    const paging = pageState[view];
    if (paging.key !== key) {
      paging.key = key;
      paging.page = 1;
    }
    const pageSize = grouped ? 24 : 60;
    paging.totalPages = Math.max(1, Math.ceil(items.length / pageSize));
    paging.page = Math.max(1, Math.min(paging.page, paging.totalPages));
    const start = (paging.page - 1) * pageSize;
    document.querySelectorAll('[data-pagination="' + view + '"]').forEach(nav => {
      nav.hidden = paging.totalPages <= 1;
      nav.replaceChildren();
      if (nav.hidden) return;
      const range = document.createElement("span");
      range.className = "pagination-range";
      range.textContent = (start + 1) + " ~ " + Math.min(start + pageSize, items.length) + (grouped ? "개" : "곡");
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
    if (next === paging.page) return;
    saveCurrentScrollPosition();
    paging.page = next;
    view === "main" ? renderMain() : renderFavorites();
    requestAnimationFrame(() => {
      const root = document.documentElement;
      const previousBehavior = root.style.scrollBehavior;
      const toolbar = view === "main" ? els.mainView.querySelector(".toolbar")
        : els.favoritesView.querySelector(".favorite-command-row");
      root.style.scrollBehavior = "auto";
      window.scrollTo(0, Math.max(0, toolbar.getBoundingClientRect().top + window.scrollY - 12));
      root.style.scrollBehavior = previousBehavior;
      document.querySelector('[data-pagination="' + view + '"] [data-page-select]')?.focus({ preventScroll: true });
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
    const label = state.category === "아티스트별" ? "아티스트와 프로듀서" : state.category;
    els.resultSummary.textContent = state.query
      ? `검색 결과 · ${filtered.length}곡`
      : `${label} · ${filtered.length}곡`;
    els.emptyState.textContent = state.category === "업데이트" ? "업데이트 목록이 없습니다." : "검색 결과가 없습니다.";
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
    els.songList.hidden = filtered.length === 0;

    els.updateSummary.hidden = state.category !== "업데이트";
    if (state.category === "업데이트") renderUpdateSummary(filtered);

    els.sortSelect.disabled = Boolean(state.query);
    els.sortSelect.title = state.query ? "검색 중에는 관련도순으로 표시됩니다." : "";
    els.songList.classList.toggle("is-list-view", state.viewMode === "list" && state.category !== "아티스트별");
    els.songList.classList.toggle("is-card-view", state.viewMode === "card" || state.category === "아티스트별");
    const grouped = !state.query && state.category === "아티스트별";
    const forcedCategory = categories.includes(state.category) ? state.category : "";
    const ordered = grouped ? groupSongs(filtered, true)
      : state.query ? filtered
        : forcedCategory ? sortFlatSongs(filtered, forcedCategory)
          : categories.flatMap(category => sortFlatSongs(filtered.filter(song => song.category === category), category));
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
    renderIndex(els.sectionIndex, entries);
    els.mainIndexButton.hidden = Boolean(state.query) || entries.length < 2;
    if (state.view === "main") activateIndex(entries);
    persistBrowseState();
  }

  function renderFavorites() {
    window.clearTimeout(favoriteSearchTimer);
    sectionSequence = 0;
    sectionPrefix = "favorites";
    renderFavoriteTabs();
    const favoriteSearch = prepareSearch(els.favoriteSearchInput.value);
    const favoriteSongs = songs.filter(song => {
      const categoryMatched = state.favoriteCategory === "전체" || hasCategory(song, state.favoriteCategory);
      const queryMatched = !state.favoriteQuery || scoreSong(song, favoriteSearch) > 0;
      return categoryMatched && queryMatched && isSongFavorite(song);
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
    if (!songs.some(isSongFavorite)) {
      els.favoriteEmptyState.replaceChildren();
      const portrait = document.createElement("img");
      portrait.src = "./assets/heki-thinking.webp";
      portrait.alt = "고민하는 표정의 Heki";
      portrait.className = "empty-heki";
      portrait.width = 180;
      portrait.height = 180;
      const message = document.createElement("span");
      message.textContent = "아직 담은 곡이 없어";
      const browse = document.createElement("button");
      browse.type = "button";
      browse.className = "empty-action";
      browse.textContent = "곡 찾기";
      browse.addEventListener("click", () => els.favoritesBack.click());
      els.favoriteEmptyState.append(portrait, message, browse);
    }
    if (!favoriteSongs.length && (state.favoriteQuery || state.favoriteCategory !== "전체")) {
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
    const pageItems = paginate(ordered, "favorites", JSON.stringify([state.favoriteCategory, state.favoriteQuery, state.favoriteMode]), grouped);
    const content = grouped
      ? buildFavoriteSections(pageItems, entries)
      : buildFavoriteQuickList(pageItems);
    els.favoriteSongList.replaceChildren(...content);
    syncSongSelection();
    renderIndex(els.favoriteSectionIndex, entries);
    els.favoriteIndexButton.hidden = state.favoriteMode === "quick"
      || Boolean(state.favoriteQuery)
      || entries.length < 2;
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
      const sortedSongs = sortFlatSongs(categorySongs, category);
      let previousGroupId = "";
      sortedSongs.forEach(song => {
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

    const expanded = Boolean(
      (state.view === "main" && state.query)
      || state.expandedGroups.has(group.info.id)
    );
    wrap.append(makeGroupHeader(group, true, indexEntries, expanded, showGroupFavorite));

    if (expanded) {
      const cards = document.createElement("div");
      cards.className = "cards collapsible-group-cards";
      cards.append(...sortSongs(group.items).map(song => makeSongCard(song, categoryOverride)));
      wrap.append(cards);
    }
    return wrap;
  }

  function groupSongs(items, combineCategories = false, categoryOverride = "") {
    const byId = new Map();
    items.forEach(song => {
      const info = getGroupInfo(song, categoryOverride);
      const id = combineCategories ? info.id : `${categoryOverride || song.category}:${info.id}`;
      if (!byId.has(id)) byId.set(id, { info, items: [] });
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
    let name = "";
    let alias = "";
    let type = "아티스트";
    const manualGroup = getManualGroup(song);
    const category = categoryOverride || song.category;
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

  function makeGroupHeader(group, collapsible, indexEntries, expanded = false, showGroupFavorite = true) {
    const header = document.createElement("div");
    header.className = "group-title-wrap";
    header.id = nextSectionId("group");

    const heading = document.createElement("h3");
    heading.className = "group-title";
    if (collapsible) {
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "group-toggle";
      toggle.dataset.groupId = group.info.id;
      toggle.setAttribute("aria-expanded", String(expanded));
      toggle.setAttribute("aria-label", `${formatGroupName(group.info)} ${expanded ? "접기" : "펼치기"}`);
      toggle.innerHTML = `
        <span class="group-heading-text">${escapeHtml(formatGroupName(group.info))}<small>${group.items.length}곡 수록</small></span>
        <span class="group-chevron" aria-hidden="true">⌄</span>
      `;
      heading.append(toggle);
    } else {
      heading.innerHTML = `${escapeHtml(formatGroupName(group.info))}<small>${group.items.length}곡 수록</small>`;
    }

    header.append(heading);
    if (showGroupFavorite) {
      const favorite = document.createElement("button");
      favorite.type = "button";
      favorite.className = "group-favorite";
      favorite.dataset.groupId = group.info.id;
      favorite.setAttribute("aria-label", `${formatGroupName(group.info)} 전곡 즐겨찾기`);
      favorite.setAttribute("aria-pressed", String(state.artistFavorites.has(group.info.id)));
      favorite.textContent = state.artistFavorites.has(group.info.id) ? "♥" : "♡";
      if (collapsible) favorite.classList.add("is-directory");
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

  function syncSongSelection() {
    const root = state.view === "favorites" ? els.favoriteSongList : els.songList;
    const cards = [...root.querySelectorAll(".song-card")];
    const selected = cards.find(card => card.dataset.song === selectedNumber);
    if (!selected) selectedNumber = null;
    cards.forEach(card => {
      const active = card === selected;
      card.classList.toggle("is-selected", active);
      const button = card.querySelector(".song-select");
      button.setAttribute("aria-expanded", String(active));
      button.setAttribute("aria-controls", "songDetails");
      card.querySelector(".song-expanded").hidden = true;
    });
    const panel = document.getElementById("songDetails");
    (state.view === "main" ? document.querySelector(".library-shell") : document.body).append(panel);
    document.body.classList.toggle("has-selected-song", Boolean(selected));
    panel.classList.toggle("has-song", Boolean(selected));
    panel.hidden = !selected;
    document.getElementById("navHome").setAttribute("aria-current", state.view === "main" ? "page" : "false");
    document.getElementById("navFavorites").setAttribute("aria-current", state.view === "favorites" ? "page" : "false");
    panel.replaceChildren();
    if (!selected) {
      return;
    }
    panel.dataset.accent = selected.dataset.accent;
    const song = songsByNumber.get(selectedNumber);
    const eyebrow = document.createElement("p");
    eyebrow.className = "detail-eyebrow";
    eyebrow.textContent = song.category;
    const title = document.createElement("h2");
    title.textContent = song.titleKo;
    const artist = document.createElement("p");
    artist.className = "detail-artist";
    artist.textContent = song.artist;
    const details = selected.querySelector(".song-expanded").cloneNode(true);
    details.removeAttribute("id");
    details.hidden = false;
    const actions = document.createElement("div");
    actions.className = "detail-actions";
    const number = selected.querySelector(".song-number").cloneNode(true);
    const favorite = selected.querySelector(".favorite").cloneNode(true);
    actions.append(number, favorite);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "detail-close";
    close.setAttribute("aria-label", "곡 정보 닫기");
    close.textContent = "×";
    panel.append(eyebrow, title, artist, actions, details, close);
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
    select.setAttribute("aria-label", `${song.titleKo} 상세정보`);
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
    `;
    body.append(select);
    const expanded = document.createElement("div");
    expanded.className = "song-expanded";
    expanded.id = `detail-${sectionPrefix}-${song.number}-${sectionSequence}`;
    expanded.hidden = true;
    select.setAttribute("aria-controls", expanded.id);
    const original = document.createElement("div");
    original.className = "song-original";
    original.textContent = song.titleOriginal;
    expanded.append(original);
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
      more.setAttribute("aria-label", `태그 ${chips.length - 3}개 더 보기`);
      more.textContent = `+${chips.length - 3}`;
      chipRow.append(more);
    }
    expanded.append(chipRow);

    const favorite = document.createElement("button");
    favorite.type = "button";
    favorite.className = "favorite";
    favorite.dataset.number = song.number;
    const pressed = isSongFavorite(song);
    favorite.setAttribute("aria-label", `${song.titleKo} 즐겨찾기`);
    favorite.setAttribute("aria-pressed", String(pressed));
    favorite.textContent = pressed ? "♥" : "♡";

    card.append(body, number, favorite, expanded);
    return card;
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
    const previous = captureFavorites();
    const groupFavorite = getGroupIds(song).some(groupId => state.artistFavorites.has(groupId));
    const currentlyFavorite = isSongFavorite(song);

    if (groupFavorite) {
      if (currentlyFavorite) {
        state.favoriteExclusions.add(number);
        state.favorites.delete(number);
        showToast("즐겨찾기에서 제외되었습니다.");
      } else {
        state.favoriteExclusions.delete(number);
        showHekiToast("즐겨찾기에 담았어", "favorite");
      }
    } else if (state.favorites.has(number)) {
      state.favorites.delete(number);
      showToast("즐겨찾기에서 제외되었습니다.");
    } else {
      state.favorites.add(number);
      state.favoriteExclusions.delete(number);
      showHekiToast("즐겨찾기에 담았어", "favorite");
    }

    saveSet("flylist:favorites", state.favorites);
    saveSet("flylist:favorite-exclusions", state.favoriteExclusions);
    if (currentlyFavorite) offerFavoriteUndo(previous);
  }

  function toggleGroupFavorite(groupId) {
    const previous = captureFavorites();
    const removing = state.artistFavorites.has(groupId);
    const groupSongs = songs.filter(song => getGroupIds(song).includes(groupId));
    if (state.artistFavorites.has(groupId)) {
      state.artistFavorites.delete(groupId);
      groupSongs.forEach(song => state.favoriteExclusions.delete(song.number));
      showToast("아티스트 즐겨찾기에서 제외되었습니다.");
    } else {
      state.artistFavorites.add(groupId);
      groupSongs.forEach(song => state.favoriteExclusions.delete(song.number));
      showHekiToast("아티스트의 곡들을 담았어", "favorite");
    }
    saveSet("flylist:favorite-artists", state.artistFavorites);
    saveSet("flylist:favorite-exclusions", state.favoriteExclusions);
    if (removing) offerFavoriteUndo(previous);
  }

  function captureFavorites() {
    return {
      favorites: new Set(state.favorites),
      artistFavorites: new Set(state.artistFavorites),
      favoriteExclusions: new Set(state.favoriteExclusions)
    };
  }

  function offerFavoriteUndo(previous) {
    showToast("즐겨찾기에서 제외되었습니다.", () => {
      Object.assign(state, previous);
      saveSet("flylist:favorites", state.favorites);
      saveSet("flylist:favorite-artists", state.artistFavorites);
      saveSet("flylist:favorite-exclusions", state.favoriteExclusions);
      renderTabs();
      renderCurrentView();
      showToast("즐겨찾기를 되돌렸습니다.");
    });
  }

  function isSongFavorite(song) {
    const groupFavorite = getGroupIds(song).some(groupId => state.artistFavorites.has(groupId));
    return state.favorites.has(song.number) || (groupFavorite && !state.favoriteExclusions.has(song.number));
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

  async function copyNumber(number) {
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
      document.body.append(input);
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
    if (copied) showHekiToast("번호 복사했어", "copy");
    else showToast(`복사할 수 없습니다. TJ ${number}`);
  }

  function exportFavorites() {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      favorites: [...state.favorites].sort(collator.compare),
      artistFavorites: [...state.artistFavorites].sort(collator.compare),
      favoriteExclusions: [...state.favoriteExclusions].sort(collator.compare)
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
      const importedFavorites = getStringArray(payload.favorites);
      const importedArtists = getStringArray(payload?.artistFavorites);
      const importedExclusions = getStringArray(payload?.favoriteExclusions);
      if (!importedFavorites.length && !importedArtists.length) {
        throw new Error("Empty favorites backup");
      }

      const previousCount = state.favorites.size + state.artistFavorites.size;
      importedFavorites.forEach(number => state.favorites.add(number));
      importedArtists.forEach(groupId => state.artistFavorites.add(groupId));
      importedExclusions.forEach(number => state.favoriteExclusions.add(number));
      pruneFavoriteState();
      renderTabs();
      state.view === "favorites" ? renderFavorites() : refreshFavoriteButtons(els.songList);
      const addedCount = state.favorites.size + state.artistFavorites.size - previousCount;
      showToast(addedCount > 0
        ? `즐겨찾기 ${addedCount}개를 불러왔어요.`
        : "이미 저장된 즐겨찾기예요.");
    } catch {
      showToast("Flylist 즐겨찾기 백업 파일을 확인해 주세요.");
    }
  }

  function isFavoritesBackup(payload) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return false;
    if (payload.version !== undefined && payload.version !== 1) return false;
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

  function loadSet(key) {
    try {
      return new Set(getStringArray(JSON.parse(localStorage.getItem(key) || "[]")));
    } catch {
      return new Set();
    }
  }

  function saveSet(key, values) {
    try {
      localStorage.setItem(key, JSON.stringify([...values]));
    } catch {
      if (!storageWarningShown) {
        storageWarningShown = true;
        setTimeout(() => showToast("브라우저 저장이 제한되어 있습니다. 즐겨찾기를 백업해 주세요."), 0);
      }
    }
  }

  function loadViewMode() {
    try {
      return localStorage.getItem("flylist:view-mode") === "list" ? "list" : "card";
    } catch {
      return "card";
    }
  }

  function saveViewMode() {
    try {
      localStorage.setItem("flylist:view-mode", state.viewMode);
    } catch {
      // View preference is optional; card view remains the fallback.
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

  function pruneFavoriteState() {
    const validNumbers = new Set(songs.map(song => song.number));
    const validGroupIds = new Set(songs.flatMap(getGroupIds));
    state.favorites = new Set([...state.favorites].filter(number => validNumbers.has(number)));
    state.favoriteExclusions = new Set([...state.favoriteExclusions].filter(number => validNumbers.has(number)));
    state.artistFavorites = new Set([...state.artistFavorites].filter(groupId => validGroupIds.has(groupId)));
    state.expandedGroups = new Set(
      [...state.expandedGroups].filter(groupId => validGroupIds.has(groupId)).slice(-16)
    );
    saveSet("flylist:favorites", state.favorites);
    saveSet("flylist:favorite-exclusions", state.favoriteExclusions);
    saveSet("flylist:favorite-artists", state.artistFavorites);
    persistBrowseState();
  }

  function migrateGroupFavoriteIds() {
    const migrations = new Map([
      ["프로듀서:honeyworks", "프로듀서:허니웍스"]
    ]);
    let changed = false;
    migrations.forEach((nextId, previousId) => {
      if (!state.artistFavorites.delete(previousId)) return;
      state.artistFavorites.add(nextId);
      changed = true;
    });
    if (changed) saveSet("flylist:favorite-artists", state.artistFavorites);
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
      .toLocaleLowerCase("ko-KR")
      .replace(/[^\p{L}\p{N}]+/gu, "");
  }

  function getSearchText(song) {
    if (searchTextCache.has(song)) return searchTextCache.get(song);
    const value = normalize([
      song.number,
      song.titleKo,
      song.titleOriginal,
      song.artist,
      song.tag,
      song.tagKo,
      ...getCustomTags(song),
      ...getAliasCandidates(song),
      ...getSearchAliasCandidates(song),
      song.category,
      ...getAlsoCategories(song),
      song.group,
      song.jpopGroup
    ].join(" "));
    searchTextCache.set(song, value);
    return value;
  }

  function getSearchFields(song) {
    if (searchFieldCache.has(song)) return searchFieldCache.get(song);
    const fields = {
      number: normalize(song.number),
      titles: [song.titleKo, song.titleOriginal].map(normalize).filter(Boolean),
      artists: [song.artist].map(normalize).filter(Boolean),
      aliases: [...getAliasCandidates(song), ...getSearchAliasCandidates(song)].map(normalize).filter(Boolean),
      groups: [song.group, song.jpopGroup, song.tag, song.tagKo].map(normalize).filter(Boolean),
      tags: getCustomTags(song).map(normalize).filter(Boolean)
    };
    fields.readings = (window.FLYLIST_READINGS?.[song.number] || []).map(normalize);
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
    const query = normalize(value);
    const terms = value.trim().split(/\s+/);
    return { query, terms: terms.length > 1 && terms.length <= 12 ? terms.map(normalize).filter(Boolean) : [] };
  }

  function scoreSong(song, { query, terms }) {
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
        scoreSearchValues(fields.otherInitials, query, 800, 650, 420));
    }
    let score = fields.number.startsWith(query) ? 900 : 0;
    score = Math.max(score, scoreSearchValues(fields.titles, query, 1200, 1000, 760));
    score = Math.max(score, scoreSearchValues(fields.artists, query, 920, 760, 560));
    score = Math.max(score, scoreSearchValues(fields.aliases, query, 880, 720, 520));
    score = Math.max(score, scoreSearchValues(fields.groups, query, 820, 680, 480));
    score = Math.max(score, scoreSearchValues(fields.tags, query, 780, 640, 440));
    if (query.length >= 2 || /[ぁ-ヿ]/.test(query)) {
      score = Math.max(score, scoreSearchValues(fields.readings, query, 1080, 710, query.length >= 3 ? 400 : 0));
      if (/[ぁ-ゖ]/.test(query)) score = Math.max(score, scoreSearchValues(fields.kana, query, 1080, 710, 400));
    }
    return Math.max(score, getSearchText(song).includes(query) ? 200 : 0);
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
      primary: normalize(song.titleKo),
      searchText: getSearchText(song),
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
        primary: normalize(value),
        keywords,
        searchText: normalize([label, ...keywords].join(" "))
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
          score = Math.max(score, entry.searchText.includes(query) ? 500 : 0);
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

  function renderIndex(container, entries) {
    container.replaceChildren();
    if (entries.length < 2) {
      container.hidden = true;
      return;
    }
    container.hidden = false;
    const tools = document.createElement("div");
    tools.className = "section-index-tools";
    const label = document.createElement("div");
    label.className = "section-index-label";
    label.textContent = "빠른 이동";
    tools.append(label);

    if (entries.length >= 8) {
      tools.classList.add("has-filter");
      const filter = document.createElement("input");
      filter.type = "search";
      filter.className = "index-filter";
      filter.placeholder = "아티스트·작품 검색";
      filter.autocomplete = "off";
      filter.setAttribute("aria-label", "빠른 이동 검색");
      tools.append(filter);
    }

    const empty = document.createElement("p");
    empty.className = "index-filter-empty";
    empty.textContent = "일치하는 항목이 없습니다.";
    empty.hidden = true;
    container.append(tools, empty, ...entries.map(makeIndexButton));
  }

  function makeIndexButton(entry) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `section-index-item is-${entry.level}`;
    button.dataset.target = entry.id;
    button.dataset.search = entry.search || entry.label;
    if (entry.category) button.dataset.accent = entry.category;
    button.setAttribute("aria-current", String(entry.id === activeIndexId));
    button.textContent = entry.label;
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
    document.querySelectorAll('.section-index-item[aria-current="true"]').forEach(button => {
      button.setAttribute("aria-current", "false");
    });
    document.querySelectorAll(`.section-index-item[data-target="${cssEscape(id)}"]`).forEach(button => {
      button.setAttribute("aria-current", "true");
      keepIndexItemVisible(button);
    });
    syncIndexButtonLabel(id);
  }

  function keepIndexItemVisible(button) {
    const container = button.closest(".section-index");
    if (!container || getComputedStyle(container).display === "none") return;
    const topLimit = container.scrollTop + (container.querySelector(".section-index-tools")?.offsetHeight || 0);
    const bottomLimit = container.scrollTop + container.clientHeight;
    if (button.offsetTop < topLimit) container.scrollTop = Math.max(0, button.offsetTop - 8);
    if (button.offsetTop + button.offsetHeight > bottomLimit) {
      container.scrollTop = button.offsetTop + button.offsetHeight - container.clientHeight + 8;
    }
  }

  function syncIndexButtonLabel(id = "") {
    const entry = state.activeIndexEntries.find(item => item.id === id);
    const label = entry?.label || "빠른 이동";
    document.querySelectorAll("[data-open-index]").forEach(button => {
      const text = button.querySelector(".index-button-label");
      if (text) text.textContent = "빠른 이동";
      button.setAttribute("aria-label", entry ? `${label} 빠른 이동 열기` : "빠른 이동 열기");
    });
  }

  function filterIndexItems(container, value, emptyElement = container.querySelector(".index-filter-empty")) {
    const query = normalize(value);
    let visibleCount = 0;
    container.querySelectorAll(".section-index-item").forEach(button => {
      const visible = !query || normalize(button.dataset.search).includes(query);
      button.hidden = !visible;
      if (visible) visibleCount += 1;
    });
    if (emptyElement) emptyElement.hidden = visibleCount > 0;
  }

  function openIndexDrawer(event) {
    if (!els.indexDrawer.hidden) return;
    closeSearchSuggestions();
    indexDrawerTrigger = event?.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    els.indexDrawerNav.replaceChildren(...state.activeIndexEntries.map(makeIndexButton));
    els.indexDrawerFilter.value = "";
    els.indexDrawerEmpty.hidden = true;
    els.indexDrawer.hidden = false;
    drawerScrollY = window.scrollY;
    document.body.style.top = `-${drawerScrollY}px`;
    document.body.classList.add("drawer-open");
    els.mainApp.inert = true;
    els.favoritesView.inert = true;
    syncVisualViewport();
    requestAnimationFrame(() => {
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

  function jumpToSection(id) {
    const target = document.getElementById(id);
    if (!target) return;
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";

    const alignTarget = () => target.scrollIntoView({ behavior: "auto", block: "start" });
    alignTarget();
    requestAnimationFrame(() => {
      alignTarget();
      requestAnimationFrame(() => {
        alignTarget();
        root.style.scrollBehavior = previousBehavior;
        setActiveIndex(id);
      });
    });
  }

  function nextSectionId(prefix) {
    sectionSequence += 1;
    return `${sectionPrefix}-${prefix}-${sectionSequence}`;
  }

  function openFavorites(pushHistory) {
    if (state.view !== "favorites") saveCurrentScrollPosition();
    if (pushHistory && location.hash !== "#favorites") history.pushState({ view: "favorites", flylistReturn: true }, "", "#favorites");
    state.view = "favorites";
    renderTabs();
    els.mainApp.hidden = true;
    els.favoritesView.hidden = false;
    document.body.classList.add("is-favorites-view");
    renderFavorites();
    persistBrowseState();
    restoreCurrentScrollPosition();
  }

  function showMainView() {
    if (state.view !== "main") saveCurrentScrollPosition();
    state.view = "main";
    renderTabs();
    els.mainApp.hidden = false;
    els.favoritesView.hidden = true;
    document.body.classList.remove("is-favorites-view");
    renderMain();
    persistBrowseState();
    restoreCurrentScrollPosition();
  }

  function syncViewFromLocation() {
    closeIndexDrawer();
    if (location.hash === "#favorites") openFavorites(false);
    else showMainView();
  }

  function getCurrentScrollKey() {
    return state.view === "favorites"
      ? `favorites:${state.favoriteCategory}:page:${pageState.favorites.page}`
      : `main:${state.category}:page:${pageState.main.page}`;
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
    const top = Number(state.scrollPositions[getCurrentScrollKey()]) || 0;
    requestAnimationFrame(() => {
      const previousBehavior = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, top);
      document.documentElement.style.scrollBehavior = previousBehavior;
    });
  }

  function normalize(value) {
    return String(value || "")
      .normalize("NFKC")
      .toLocaleLowerCase("ko-KR")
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
