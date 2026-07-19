import gsap from "https://cdn.jsdelivr.net/npm/gsap@3.13.0/index.js";
import { ScrollTrigger } from "https://cdn.jsdelivr.net/npm/gsap@3.13.0/ScrollTrigger.js";
import Lenis from "https://cdn.jsdelivr.net/npm/lenis@1.1.18/dist/lenis.mjs";
import { SplitText } from "https://cdn.jsdelivr.net/npm/gsap@3.13.0/SplitText.js";

gsap.registerPlugin(ScrollTrigger, SplitText);

document.addEventListener("DOMContentLoaded", () => {
  const lenis = new Lenis();
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);

  const heroSection = document.querySelector(".hero");
  const heroBackground = document.querySelector(".hero-bg");
  const heroContent = document.querySelector(".hero-content");
  const heroRevealer = document.querySelector(".hero-revealer");
  const heroImagesWrapper = document.querySelector(".hero-images");
  const heroImages = gsap.utils.toArray(".hero-img");
  const heroOutroContent = document.querySelector(".hero-outro-content");

  // const heroOutroSplit = new SplitText(heroOutroContent.querySelector("h1"), {
  //   type: "words",
  //   wordsClass: "outro-word",
  // });

  // gsap.set(heroOutroSplit.words, { yPercent: 120, opacity: 0 });

  const heroOutroClone = heroOutroContent.cloneNode(true);
  heroOutroContent.classList.add("hero-outro-left");
  heroOutroClone.classList.add("hero-outro-right");
  heroOutroContent.parentNode.appendChild(heroOutroClone);

  gsap.set(".hero-outro-left", {
    clipPath: "polygon(0% 0%, 50% 0%, 50% 100%, 0% 100%)",
  });
  gsap.set(".hero-outro-right", {
    clipPath: "polygon(50% 0%, 100% 0%, 100% 100%, 50% 100%)",
  });

  gsap.set(heroImagesWrapper, { scale: 1 });

  const heroScrollTimeline = gsap.timeline({
    scrollTrigger: {
      trigger: heroSection,
      start: "top top",
      end: () => `+=${window.innerHeight * 7}`,
      pin: true,
      pinSpacing: false,
      scrub: true,
      invalidateOnRefresh: true,
    },
  });

  heroScrollTimeline.to(heroBackground, { scale: 1, duration: 0.5 }, 0);

  heroScrollTimeline.to(
    heroRevealer,
    {
      clipPath: "polygon(49.5% 0%, 50.5% 0%, 50.5% 100%, 49.5% 100%)",
      duration: 0.2,
    },
    0,
  );

  heroScrollTimeline.to(
    heroRevealer,
    {
      clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
      duration: "0.3",
    },
    0.2,
  );

  const cascadeStart = 0.4;
  const cascadeStagger = 0.04;
  const cascadeDuration = 0.16;

  heroImages.forEach((heroImage, index) => {
    heroScrollTimeline.to(
      heroImage,
      {
        clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
        scale: 1,
        duration: cascadeDuration,
      },
      cascadeStart + index * cascadeStagger,
    );
  });

  heroScrollTimeline.to(
    ".hero-outro-content",
    { scale: 1, duration: cascadeDuration },
    cascadeStart + heroImages.length * cascadeStagger + cascadeStagger * 0.5,
  );

  heroScrollTimeline.set(
    [heroBackground, heroContent, heroRevealer, heroImagesWrapper],
    { autoAlpha: 0 },
    0.7,
  );

  heroScrollTimeline.set(heroSection, { backgroundColor: "transparent" }, 0.7);

  heroScrollTimeline.to(
    ".hero-outro-left",
    { xPercent: -150, duration: 0.3 },
    0.7,
  );

  heroScrollTimeline.to(
    ".hero-outro-right",
    { xPercent: 50, duration: 0.3 },
    0.7,
  );

  heroScrollTimeline.to(
    ".outro-word",
    {
      yPercent: 0,
      opacity: 1,
      duration: cascadeDuration,
      stagger: 0.02,
      ease: "power2.out",
    },
    cascadeStart + heroImages.length * cascadeStagger + cascadeStagger * 0.5,
  );

  const aboutSplit = new SplitText(".about-content h3, .about-content p", {
    type: "lines, words",
    linesClass: "line",
  });

  gsap.set(aboutSplit.words, { yPercent: 100, opacity: 0 });

  gsap.to(aboutSplit.words, {
    yPercent: 0,
    opacity: 1,
    duration: 0.9,
    stagger: 0.02,
    ease: "power3.out",
    scrollTrigger: {
      trigger: ".about",
      start: "top 70%",
    },
  });

  const navbar = document.querySelector(".navbar");
  let lastScroll = 0;
  let navVisible = true;

  lenis.on("scroll", ({ scroll }) => {
    const isScrollingDown = scroll > lastScroll;

    if (isScrollingDown && navVisible && scroll > 80) {
      navVisible = false;
      gsap.to(navbar, { yPercent: -150, duration: 0.4, ease: "power2.out" });
    } else if (!isScrollingDown && !navVisible) {
      navVisible = true;
      gsap.to(navbar, { yPercent: 0, duration: 0.4, ease: "power2.out" });
    }

    lastScroll = scroll;
  });
});
