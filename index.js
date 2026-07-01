/* ------------------------------------------------------------------ */
/*  Tiny helpers (replaces the old utils-v3.js dependency)             */
/* ------------------------------------------------------------------ */

const isTouchDevice = () =>
	window.matchMedia("(hover: none), (pointer: coarse)").matches;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const interpolateRange = (value, inMin, inMax, outMin, outMax) =>
	outMin + ((value - inMin) * (outMax - outMin)) / (inMax - inMin);

const resolveElement = (selector) =>
	typeof selector === "string" ? document.querySelector(selector) : selector;

// "large viewport height" - accounts for mobile browser chrome collapsing
const getLVH = () =>
	window.visualViewport ? window.visualViewport.height : window.innerHeight;

const getCssVarValue = (el, varName, asNumber = false) => {
	const raw = getComputedStyle(el).getPropertyValue(varName).trim();
	return asNumber ? parseFloat(raw) : raw;
};

// fn runs on the next animation frame, or after `delay` ms if given
const nextTick = (fn, delay = 0) =>
	delay > 0 ? setTimeout(fn, delay) : requestAnimationFrame(fn);

const setupExternalLinks = () => {
	document.querySelectorAll('a[href^="http"]').forEach((link) => {
		if (!link.href.includes(window.location.hostname)) {
			link.target = "_blank";
			link.rel = "noopener noreferrer";
		}
	});
};

/* ------------------------------------------------------------------ */
/*  GSAP / ScrollTrigger setup                                         */
/* ------------------------------------------------------------------ */

gsap.registerPlugin(ScrollTrigger);

ScrollTrigger.config({
	limitCallbacks: true,
	ignoreMobileResize: true,
	autoRefreshEvents: "DOMContentLoaded,load"
});

/* ------------------------------------------------------------------ */
/*  Smooth scrolling: Lenis instead of ScrollSmoother                  */
/*                                                                      */
/*  ScrollSmoother pins .viewport-wrapper (position:fixed) and          */
/*  manually translates .content-scroll to fake smooth scrolling.       */
/*  Lenis smooths the REAL window.scrollY on every rAF tick instead,    */
/*  so ScrollTrigger just needs to be told to re-check on each Lenis    */
/*  scroll tick -- no wrapper/content split, no fixed positioning.      */
/* ------------------------------------------------------------------ */

let lenis = null;

const initSmoothScroll = () => {
	if (typeof gsap === "undefined" || typeof Lenis === "undefined" || isTouchDevice()) {
		document.body.classList.add("normalize-scroll");
		return null;
	}

	lenis = new Lenis({
		duration: 1.2,
		smoothWheel: true,
		wheelMultiplier: 1
	});

	lenis.on("scroll", ScrollTrigger.update);

	gsap.ticker.add((time) => {
		lenis.raf(time * 1000);
	});
	gsap.ticker.lagSmoothing(0);

	return lenis;
};

/* ------------------------------------------------------------------ */
/*  Carousel factory (same logic as before, utils calls swapped out)   */
/* ------------------------------------------------------------------ */

const createCarousel = () => {
	let DOM = {};
	let swiper = null;
	let swiperInitialized = false;
	let gsapAnimation = null;

	let isScrubActive = false;
	let isSwiperNavigation = false;
	let centeredSlides = true;
	let currentActiveSlideIndex = 0;
	let options = {};
	let slidesInteraction = false;
	let isTouching = false;
	let slideOpacity = true;

	const defaultOptions = {
		selector: null,
		centeredSlides: true,
		slideOpacity: true,
		isScrubActive: false,
		isScrubOnTouchActive: false,
		scrubDir: 1
	};

	const _initializeSwiper = (selectorEl) => {
		if (!selectorEl) return;

		const swiperOptions = {
			init: false,
			runCallbacksOnInit: true,
			direction: "horizontal",
			slidesPerView: "auto",
			centeredSlides,
			centeredSlidesBounds: false,
			slidesOffsetBefore: _getSlidesOffset(),
			slidesOffsetAfter: _getSlidesOffsetAfter(),
			spaceBetween: 0,
			initialSlide: currentActiveSlideIndex,
			loop: false,
			speed: 700,
			roundLengths: false,
			preloadImages: false,
			touchMoveStopPropagation: false,
			threshold: isTouchDevice() ? 10 : 6,
			passiveListeners: true,
			preventClicks: true,
			watchSlidesProgress: slideOpacity,
			watchSlidesVisibility: false,
			grabCursor: !isTouchDevice(),
			customTransition: true,
			slideToClickedSlide: false,
			virtualTranslate: false,
			watchOverflow: false,
			resistanceRatio: 0.85,
			on: {
				init: _onSwiperInit,
				setTransition: _onSetTransition,
				progress: _onSwiperProgress,
				touchStart: _onTouchStart
			}
		};

		// Add scrub-specific config
		if (isScrubActive) {
			swiperOptions.updateOnWindowResize = false;
			swiperOptions.grabCursor = false;
			DOM.swiper.classList.add("swiper-no-swiping");
		} else {
			// Attach pagination only if it exists
			if (DOM.swiperPagination) {
				swiperOptions.pagination = {
					el: DOM.swiperPagination,
					type: "bullets",
					clickable: true
				};
			}

			// Setup navigation buttons if available and non touch
			if (!isTouchDevice()) _setupNavigation();

			// Attach bounds-checking callbacks
			swiperOptions.on.touchMove = _onTouchMove;
			swiperOptions.on.touchEnd = _onTouchEnd;
			swiperOptions.on.transitionStart = _checkBounds;
			swiperOptions.on.transitionEnd = _checkBounds;
		}

		swiper = new Swiper(selectorEl, swiperOptions);

		nextTick(() => {
			swiper.init();
			_updateSwiperStateByProgress(0);
			_update();
		});
	};

	const _getSlideSpacing = () => {
		return DOM.cachedSlideSpacing ?? 0;
	};

	const _getSlidesOffset = () => {
		const spacingOffset = _getSlideSpacing();
		const bodyWidth = document.body.clientWidth;
		const maxWrapperSize = _getMaxWrapperSize();
		const adjustedMax = maxWrapperSize + 0.5;
		const viewportWidth = window.innerWidth;

		if (viewportWidth < adjustedMax) {
			return centeredSlides && viewportWidth > DOM.mdBreakpoint
				? 0
				: spacingOffset;
		}

		if (centeredSlides) return 0;

		const wrapperWidth = maxWrapperSize - spacingOffset;
		const padding = (bodyWidth - wrapperWidth) * 0.5;

		return Math.max(padding, spacingOffset);
	};

	const _getSlidesOffsetAfter = () => {
		const beforeOffset = _getSlidesOffset();

		if (centeredSlides || !swiperInitialized || !swiper) {
			return beforeOffset;
		}

		const slides = swiper.slides || [];
		const spacing = _getSlideSpacing();
		const slideCount = slides.length;

		let totalSlideWidth = 0;
		for (let i = 0; i < slideCount; i++) {
			totalSlideWidth += slides[i]?.offsetWidth || 0;
		}

		const containerWidth = swiper.width;
		const remainingSpace = containerWidth - beforeOffset - totalSlideWidth;

		if (remainingSpace > 0) {
			const compensation =
				Math.round(remainingSpace + spacing * (slideCount - 1)) + 1;
			return -compensation;
		}

		return beforeOffset;
	};

	const _checkBounds = () => {
		if (!swiper || !swiperInitialized || !isSwiperNavigation) return;

		const isBeginning = swiper.isBeginning;
		const isEnd = swiper.isEnd;

		_updateSwiperNavigation(isBeginning, isEnd);
	};

	const _setupNavigation = () => {
		const container = DOM.swiperNavigationContainer;
		if (!container) return;

		DOM.swiperNext = container.querySelector(".swiper-next");
		DOM.swiperPrev = container.querySelector(".swiper-prev");
		isSwiperNavigation = true;

		if (DOM.swiperNext) {
			DOM.swiperNext.addEventListener("click", () => {
				swiper.slideTo(swiper.activeIndex + 1);
			});
		}

		if (DOM.swiperPrev) {
			DOM.swiperPrev.addEventListener("click", () => {
				swiper.slideTo(swiper.activeIndex - 1);
			});
		}
	};

	const _onSwiperInit = () => {
		swiperInitialized = true;
		_toggleSlidesInteraction(true);
	};

	const _toggleSlidesInteraction = (enabled = true) => {
		if (!swiperInitialized || !swiper || slidesInteraction == enabled) return;
		const slides = swiper.slides;
		const len = slides.length;
		let slide;
		for (let i = 0; i < len; i++) {
			slide = slides[i];
			if (!slide) continue;
			slide.classList.toggle("no-interaction", !enabled);
		}

		slidesInteraction = enabled;
	};

	const _onSetTransition = (speed) => {
		if (!swiperInitialized || !swiper) return;

		const slides = swiper.slides;
		const len = slides.length;
		let slide;

		for (let i = 0; i < len; i++) {
			slide = slides[i];
			if (slide && slide.style) {
				slide.style.transition = `${speed}ms`;
			}
		}
	};

	// Constants for Swiper slide opacity effect
	const OPACITY_THRESHOLD = 0.6;
	const OPACITY_DIFF_THRESHOLD = 0.01;
	const OPACITY_MIN_PROGRESS = 0.25;
	const OPACITY_MAX_PROGRESS = 0.85;
	const OPACITY_MIN_VALUE = 0.25;
	const OPACITY_MAX_VALUE = 1;

	const _onSwiperProgress = (progress) => {
		if (!swiperInitialized || !swiper || !slideOpacity) return;

		const slides = swiper.slides;
		const len = slides.length;

		let i = 0,
			slide,
			slideProgress,
			absProgress,
			opacity,
			currentOpacity,
			hasClass;

		while (i < len) {
			slide = slides[i++];
			if (!slide) continue;

			slideProgress = clamp(slide.progress ?? -1, -1, 1);
			absProgress = clamp(
				Math.abs(slideProgress),
				OPACITY_MIN_PROGRESS,
				OPACITY_MAX_PROGRESS
			);
			opacity = interpolateRange(
				absProgress,
				OPACITY_MIN_PROGRESS,
				OPACITY_MAX_PROGRESS,
				OPACITY_MAX_VALUE,
				OPACITY_MIN_VALUE
			);
			opacity = ((opacity * 1000) | 0) / 1000;

			currentOpacity = parseFloat(slide.style.opacity || 1);
			if (Math.abs(currentOpacity - opacity) > OPACITY_DIFF_THRESHOLD) {
				slide.style.opacity = opacity;
			}

			if (!isTouching) {
				hasClass = slide.classList.contains("no-interaction");
				opacity < OPACITY_THRESHOLD
					? !hasClass && slide.classList.add("no-interaction")
					: hasClass && slide.classList.remove("no-interaction");
			}
		}
	};

	const _onTouchStart = () => {
		if (!swiperInitialized || !swiper || isScrubActive) return;

		const slides = swiper.slides;
		const len = slides.length;
		let slide;

		for (let i = 0; i < len; i++) {
			slide = slides[i];
			if (slide && slide.style) {
				slide.style.transition = "";
			}
		}
	};

	const _onTouchMove = () => {
		if (!swiperInitialized || !swiper || isScrubActive) return;
		isTouching = true;
		if (!isTouchDevice()) {
			_toggleSlidesInteraction(false);
		}
	};

	const _onTouchEnd = () => {
		if (!swiperInitialized || !swiper || isScrubActive) return;
		isTouching = false;
		_checkBounds();
		if (!isTouchDevice()) {
			_toggleSlidesInteraction(true);
		}
	};

	const _update = () => {
		_updateSwiper();
		_updateTextBeforeWrapper();
		_updateSwiperNavigationContainer();
	};

	const _getSlideSpacingFromDOM = () => {
		const spacingEl = DOM.swiperSpacing;
		return spacingEl ? Math.ceil(spacingEl.offsetWidth) : 0;
	};

	const _updateSwiper = () => {
		if (!swiperInitialized || !swiper) return;

		swiper.transitionEnd?.();

		const isSmallScreen = window.innerWidth < DOM.mdBreakpoint;
		centeredSlides = isSmallScreen ? false : options.centeredSlides;

		DOM.cachedSlideSpacing = _getSlideSpacingFromDOM();

		swiper.params.slidesOffsetBefore = _getSlidesOffset();
		swiper.params.slidesOffsetAfter = _getSlidesOffsetAfter();
		swiper.params.spaceBetween = _getSlideSpacing();
		swiper.params.centeredSlides = centeredSlides;

		swiper.update();
		swiper.pagination?.update?.();

		_onSwiperProgress(swiper.progress);
	};

	const _updateSwiperNavigation = (isBeginning, isEnd) => {
		if (!isSwiperNavigation) return;

		if (DOM.swiperNext) {
			const nextClassList = DOM.swiperNext.classList;
			const shouldBeHidden = isEnd;
			if (nextClassList.contains("hide") !== shouldBeHidden) {
				nextClassList.toggle("hide", shouldBeHidden);
			}
		}

		if (DOM.swiperPrev) {
			const prevClassList = DOM.swiperPrev.classList;
			const shouldBeHidden = isBeginning;
			if (prevClassList.contains("hide") !== shouldBeHidden) {
				prevClassList.toggle("hide", shouldBeHidden);
			}
		}
	};

	const _updateTextBeforeWrapper = () => {
		const { textBefore, mediaContainerRef } = DOM;
		if (!swiper || !textBefore || !mediaContainerRef) return;

		const bodyWidth = document.body.clientWidth;
		const slideWidth = mediaContainerRef.offsetWidth;
		const wDiff = Math.max(0, (bodyWidth - _getMaxWrapperSize()) * 0.5);

		const slideOffset = centeredSlides
			? (bodyWidth - slideWidth) * 0.5 + _getSlidesOffset()
			: _getSlidesOffset();

		const beforeWidth = bodyWidth - slideOffset - wDiff;
		const marginLeft = slideOffset;

		textBefore.style.cssText = `--swiper-text-before-width: ${beforeWidth}px; --swiper-text-before-margin-left: ${marginLeft}px;`;
	};

	let lastNavigationHeight = -1;

	const _updateSwiperNavigationContainer = () => {
		const { swiperNavigationContainer, mediaContainerRef } = DOM;
		if (!swiper || !swiperNavigationContainer || !mediaContainerRef) return;

		const height = mediaContainerRef.offsetHeight;
		if (height === lastNavigationHeight) return;

		swiperNavigationContainer.style.setProperty(
			"--swiper-navigation-height",
			`${height}px`
		);
		lastNavigationHeight = height;
	};

	const _proxy = {
		set _updateSwiperStateByProgress(value) {
			_updateSwiperStateByProgress(value);
		}
	};

	const _initializeGsapAnimation = () => {
		if (!isScrubActive || gsapAnimation) return;

		const slowDownFactor = 0.5;

		let cachedWrapperWidth = DOM.swiperWrapper?.offsetWidth || 0;
		let cachedSlideHeight =
			(swiper?.slides.length || 0) * getLVH() * slowDownFactor;

		gsapAnimation = gsap.to(_proxy, {
			_updateSwiperStateByProgress: 1,
			duration: 1,
			ease: "none",
			scrollTrigger: {
				id: `pin-${options.selector?.replace("#", "")}`,
				trigger: DOM.trigger,
				pin: DOM.pin,
				pinSpacing: true,
				scrub: true,
				invalidateOnRefresh: true,

				start: () => `${DOM.trigger.offsetHeight * 0.5}px ${getLVH() * 0.5}px`,

				end: () => `+=${Math.max(cachedWrapperWidth, cachedSlideHeight)}px`,

				onRefreshInit: () => {
					if (swiper && swiperInitialized) {
						swiper.updateSize();
						_update();
					}

					cachedWrapperWidth = DOM.swiperWrapper?.offsetWidth || 0;
					cachedSlideHeight =
						(swiper?.slides.length || 0) * getLVH() * slowDownFactor;
				},

				onRefresh: () => {
					if (swiper && swiperInitialized) {
						_update();
					}
				}
			}
		});
	};

	const _updateSwiperStateByProgress = (progress) => {
		if (!swiper || !swiperInitialized) return;

		const clamped = clamp(isNaN(progress) ? 0 : progress, 0, 1);

		const directionAdjusted = options.scrubDir === -1 ? 1 - clamped : clamped;

		const min = swiper.minTranslate();
		const max = swiper.maxTranslate();
		const translate = (max - min) * directionAdjusted + min;

		swiper.translateTo(translate, 0);
		swiper.updateActiveIndex();
		swiper.updateSlidesClasses();
	};

	const _getMaxWrapperSize = () => {
		const val = DOM.maxWrapperSize;
		return Number.isFinite(val) && val > 0 ? val : document.body.clientWidth;
	};

	const _reset = () => {
		DOM = Object.create(null);
		swiper = null;
		swiperInitialized = false;
		gsapAnimation = null;

		isScrubActive = false;
		isSwiperNavigation = false;
		centeredSlides = true;
		slideOpacity = true;
		currentActiveSlideIndex = 0;

		options = { ...defaultOptions };
	};

	const initialize = (opts = {}) => {
		_reset();
		options = { ...defaultOptions, ...opts };

		const el = resolveElement(options.selector);
		if (!el) {
			console.warn("[gsapSwiper] Invalid or missing selector.");
			return;
		}

		const swiperEl = el.querySelector(".swiper-container");
		const wrapperEl = swiperEl?.querySelector(".swiper-wrapper") || null;
		const spacingEl = swiperEl?.querySelector(".swiper-column-gap") || null;

		DOM.el = el;
		DOM.mediaContainerRef = el.querySelector(".media-container");
		DOM.textBefore = el.querySelector(".text-before");
		DOM.swiper = swiperEl;
		DOM.swiperSpacing = spacingEl;
		DOM.swiperWrapper = wrapperEl;

		DOM.cachedSlideSpacing = null;

		centeredSlides = options.centeredSlides;
		slideOpacity = options.slideOpacity;

		DOM.maxWrapperSize = getCssVarValue(el, "--max-wrapper-size", true);
		DOM.mdBreakpoint = getCssVarValue(el, "--md-breakpoint", true) + 0.5;

		isScrubActive = !isTouchDevice() && options.isScrubActive;
		if (isTouchDevice() && options.isScrubOnTouchActive) {
			isScrubActive = true;
		}

		if (!DOM.swiper) {
			console.warn(
				`[gsapSwiper] Could not find .swiper-container in ${options.selector}`
			);
			return;
		}

		if (isScrubActive) {
			el.dataset.scrub = "true";
			DOM.pin = swiperEl;
			DOM.trigger = wrapperEl;
			_initializeGsapAnimation();
		} else {
			DOM.swiperPagination = el.querySelector(".swiper-pagination");
			DOM.swiperNavigationContainer = el.querySelector(
				".swiper-navigation-container"
			);
		}

		_initializeSwiper(swiperEl);
	};

	return {
		initialize,
		update: () => {
			if (swiperInitialized && swiper) _update();
		},
		isScrubbing: () => isScrubActive
	};
};

/* ------------------------------------------------------------------ */
/*  Boot                                                                */
/* ------------------------------------------------------------------ */

document.addEventListener("DOMContentLoaded", () => {
	initSmoothScroll();

	const carousels = [];

	const carousel1 = createCarousel();
	carousel1.initialize({
		selector: "#carousel_1",
		isScrubActive: true,
		isScrubOnTouchActive: true
	});
	carousels.push(carousel1);

	const carousel2 = createCarousel();
	carousel2.initialize({
		selector: "#carousel_2",
		isScrubActive: false,
		slideOpacity: false
	});
	carousels.push(carousel2);

	const carousel3 = createCarousel();
	carousel3.initialize({
		selector: "#carousel_3",
		isScrubActive: true,
		isScrubOnTouchActive: true,
		slideOpacity: false,
		scrubDir: -1
	});
	carousels.push(carousel3);

	const globalRefresh = () => {
		carousels.forEach((instance) => {
			if (!instance.isScrubbing()) {
				instance.update();
			}
		});

		ScrollTrigger.refresh();
	};

	const hideBlocker = () => {
		const blocker = document.getElementById("app_blocker");
		if (!blocker) return;

		blocker.classList.add("hide");

		const cleanup = () => {
			blocker.removeEventListener("transitionend", cleanup);
			blocker.remove();
		};

		blocker.addEventListener("transitionend", cleanup);
		setTimeout(() => {
			if (document.body.contains(blocker)) blocker.remove();
		}, 350);
	};

	if (isTouchDevice()) {
		window.addEventListener("orientationchange", () => {
			nextTick(globalRefresh, 500);
		});
	} else {
		window.addEventListener("resize", () => {
			nextTick(globalRefresh);
		});
	}

	setupExternalLinks();

	nextTick(() => {
		globalRefresh();
		hideBlocker();
	}, 300);
});