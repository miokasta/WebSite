const menuButton = document.querySelector('.menu-toggle');


const navigation = document.querySelector('.site-nav');
const siteHeader = document.querySelector('.site-header');
const navigationLinks = [...navigation.querySelectorAll('a[href^="#"]')];

const setActiveNavigation = (activeLink) => {
  navigationLinks.forEach((link) => {
    const isActive = link === activeLink;
    link.classList.toggle('active', isActive);
    if (isActive) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
};

const updateActiveNavigation = () => {
  const bound = siteHeader.offsetHeight + innerHeight * .24;
  let active = navigationLinks[0];
  for (const link of navigationLinks) {
    if (document.querySelector(link.hash).getBoundingClientRect().top <= bound) active = link;
  }
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) active = navigationLinks[navigationLinks.length-1];
  if (!active.classList.contains('active') || !active.hasAttribute('aria-current')) setActiveNavigation(active);
};

let navigationFrame;
const requestNavigationUpdate = () => {
  cancelAnimationFrame(navigationFrame);
  navigationFrame = requestAnimationFrame(updateActiveNavigation);
};

window.addEventListener('scroll', requestNavigationUpdate, { passive: true });
window.addEventListener('resize', requestNavigationUpdate);
window.addEventListener('load', updateActiveNavigation);
updateActiveNavigation();

menuButton.addEventListener('click', () => {
  const isOpen = navigation.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(isOpen));
});

navigation.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    setActiveNavigation(link);
    navigation.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
  });
});



const track = document.querySelector('.music-track');
const releaseCards = [...track.querySelectorAll('.release-card')];
const musicCarouselCount = document.querySelector('#music-carousel-count');
let releaseIndex = 0;
const updateMusicCarouselCount = () => {
  musicCarouselCount.textContent = `${String(releaseIndex + 1).padStart(2, '0')} / ${String(releaseCards.length).padStart(2, '0')}`;
};
const moveCarousel = (direction) => {
  releaseIndex = (releaseIndex + direction + releaseCards.length) % releaseCards.length;
  updateMusicCarouselCount();
  const targetCard = releaseCards[releaseIndex];
  track.classList.add('is-moving');
  track.scrollTo({ left: targetCard.offsetLeft - track.offsetLeft, behavior: 'smooth' });
  window.setTimeout(() => track.classList.remove('is-moving'), 500);
};

document.querySelector('.music-prev').addEventListener('click', () => moveCarousel(-1));
document.querySelector('.music-next').addEventListener('click', () => moveCarousel(1));
let musicScrollFrame;
track.addEventListener('scroll', () => {
  cancelAnimationFrame(musicScrollFrame);
  musicScrollFrame = requestAnimationFrame(() => {
    const visibleLeft = track.scrollLeft;
    releaseIndex = releaseCards.reduce((closestIndex, card, index) => {
      const cardLeft = card.offsetLeft - track.offsetLeft;
      const closestLeft = releaseCards[closestIndex].offsetLeft - track.offsetLeft;
      return Math.abs(cardLeft - visibleLeft) < Math.abs(closestLeft - visibleLeft) ? index : closestIndex;
    }, 0);
    updateMusicCarouselCount();
  });
}, { passive: true });

const toast = document.querySelector('.toast');
let toastTimer;
const showToast = (message) => {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
};

document.querySelectorAll('[data-platform]').forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    showToast(`${link.dataset.platform} link coming soon`);
  });
});



document.querySelector('#newsletter-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const email = document.querySelector('#email');
  document.querySelector('#form-message').textContent = 'Newsletter signup is coming soon. Your address has not been stored.';
  event.target.reset();
});

document.querySelector('#year').textContent = new Date().getFullYear();

document.querySelectorAll('.brand-name, .wordmark, .hero-copy h1, .release-card > p').forEach((wordmark) => {
  wordmark.textContent = wordmark.textContent.replaceAll('A', 'Λ');
});

const spotifyPlayer = document.querySelector('#spotify-player');
document.querySelectorAll('.release-card[data-spotify-id]').forEach((card) => {
  const selectSpotifyTrack = () => {
    spotifyPlayer.src = `https://open.spotify.com/embed/track/${card.dataset.spotifyId}?utm_source=generator&theme=0`;
    releaseIndex = releaseCards.indexOf(card);
    updateMusicCarouselCount();
    releaseCards.forEach((item) => item.classList.toggle('is-listening', item === card));
  };
  card.querySelector('.track-play').addEventListener('click', selectSpotifyTrack);
});

const siteVideos = [...document.querySelectorAll('.site-video')];
siteVideos.forEach((video) => {
  video.muted = true;
  video.defaultMuted = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');

  const configureVideoFragment = () => {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    if (!duration) return;

    const lastSeconds = Number(video.dataset.lastSeconds || 0);
    const requestedStart = Number(video.dataset.fragmentStart || 0);
    const requestedLength = Number(video.dataset.fragmentLength || 300);
    const loopStart = lastSeconds
      ? Math.max(0, duration - lastSeconds)
      : Math.min(requestedStart, Math.max(0, duration - 0.25));
    const loopEnd = lastSeconds
      ? duration
      : Math.min(duration, loopStart + requestedLength);

    video.dataset.loopStart = String(loopStart);
    video.dataset.loopEnd = String(loopEnd);
    if (video.currentTime < loopStart || video.currentTime >= loopEnd) video.currentTime = loopStart;
  };

  video.addEventListener('loadedmetadata', configureVideoFragment);
  video.addEventListener('timeupdate', () => {
    const loopStart = Number(video.dataset.loopStart || 0);
    const loopEnd = Number(video.dataset.loopEnd || video.duration || 0);
    if (loopEnd && video.currentTime >= loopEnd - 0.12) {
      video.currentTime = loopStart;
      video.play().catch(() => {});
    }
  });
  video.addEventListener('play', () => {
    const loopStart = Number(video.dataset.loopStart || 0);
    const loopEnd = Number(video.dataset.loopEnd || video.duration || 0);
    if (video.currentTime < loopStart || (loopEnd && video.currentTime >= loopEnd)) video.currentTime = loopStart;
  });
  video.addEventListener('click', () => {
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  });
});

const siteVideoObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    const video = entry.target;
    if (entry.isIntersecting && video.dataset.previewPaused !== 'true') video.play().catch(() => {});
    else video.pause();
  });
}, { threshold: 0.25 });
siteVideos.forEach((video) => siteVideoObserver.observe(video));

const youtubeFrames = [...document.querySelectorAll('.youtube-video-frame[data-video-id]')];
if (youtubeFrames.length) {
  const youtubePlayers = new Map();
  const youtubeLoopTimers = new Map();

  window.onYouTubeIframeAPIReady = () => {
    youtubeFrames.forEach((frame) => {
      const target = frame.firstElementChild;
      const requestedStart = Number(frame.dataset.fragmentStart || 0);
      const requestedLength = Number(frame.dataset.fragmentLength || 300);
      const lastSeconds = Number(frame.dataset.lastSeconds || 0);

      const player = new YT.Player(target.id, {
        videoId: frame.dataset.videoId,
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          modestbranding: 1,
          playsinline: 1,
          rel: 0
        },
        events: {
          onReady: (event) => {
            const duration = event.target.getDuration();
            const loopStart = lastSeconds ? Math.max(0, duration - lastSeconds) : Math.min(requestedStart, Math.max(0, duration - 1));
            const loopEnd = lastSeconds ? duration : Math.min(duration, loopStart + requestedLength);
            frame.dataset.loopStart = String(loopStart);
            frame.dataset.loopEnd = String(loopEnd);
            event.target.mute();
            if (typeof event.target.setPlaybackQuality === 'function') {
              event.target.setPlaybackQuality('hd1080');
            }
            event.target.seekTo(loopStart, true);
            event.target.playVideo();

            clearInterval(youtubeLoopTimers.get(frame));
            youtubeLoopTimers.set(frame, setInterval(() => {
              if (event.target.getCurrentTime() >= loopEnd - 0.3) {
                event.target.seekTo(loopStart, true);
                event.target.playVideo();
              }
            }, 250));
          },
          onStateChange: (event) => {
            if (event.data === YT.PlayerState.ENDED) {
              event.target.seekTo(Number(frame.dataset.loopStart || 0), true);
              event.target.playVideo();
            }
          }
        }
      });
      youtubePlayers.set(frame, player);
    });

    const youtubeObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const player = youtubePlayers.get(entry.target);
        if (!player || typeof player.playVideo !== 'function') return;
        if (entry.isIntersecting) player.playVideo();
        else player.pauseVideo();
      });
    }, { threshold: 0.18 });
    youtubeFrames.forEach((frame) => youtubeObserver.observe(frame));
  };

  const youtubeApi = document.createElement('script');
  youtubeApi.src = 'https://www.youtube.com/iframe_api';
  youtubeApi.async = true;
  document.head.appendChild(youtubeApi);
}

const videoGalleryTrack = document.querySelector('.video-gallery-track');
const liveSection = document.querySelector('#videos');
const previewToggle = liveSection?.querySelector('.live-preview-toggle');
if (videoGalleryTrack && previewToggle) {
  const screens = [...videoGalleryTrack.querySelectorAll('.video-gallery-card')];
  const previews = screens.map(screen => screen.querySelector('video'));
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame = 0;

  function applyPlayback() {
    previewToggle.textContent = paused ? 'Play previews' : 'Pause previews';
    previews.forEach(video => {
      video.autoplay = false;
      if (paused) {
        video.dataset.previewPaused = 'true';
        video.pause();
      } else {
        delete video.dataset.previewPaused;
        const bounds = video.getBoundingClientRect();
        if (bounds.bottom > 0 && bounds.top < innerHeight) video.play().catch(() => {});
      }
    });
  }

  function lightCurrentSet() {
    frame = 0;
    const center = innerHeight / 2;
    const active = screens.findIndex(screen => screen.getBoundingClientRect().bottom > center);
    liveSection.dataset.lighting = (screens[active] ?? screens.at(-1)).dataset.lighting;
  }

  function scheduleLighting() {
    if (!frame) frame = requestAnimationFrame(lightCurrentSet);
  }

  previewToggle.addEventListener('click', () => {
    paused = !paused;
    applyPlayback();
  });
  for (const screen of screens) {
    const picker = screen.querySelector('.live-light-picker');
    const buttons = picker.querySelectorAll('[data-mode]');
    const stage = screen.querySelector('.live-stage');
    const focus = screen.querySelector('.live-focus');
    let focusTimer;
    let encoreTimer;
    for (const button of buttons) {
      button.addEventListener('click', () => {
        screen.dataset.lighting = button.dataset.mode;
        buttons.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
        scheduleLighting();
      });
    }
    function aimLight(x) {
      stage.style.setProperty('--light-focus', (x * 100) + '%');
      stage.style.setProperty('--light-aim', ((x - .5) * 17) + 'deg');
    }
    stage.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || event.target.closest('.video-youtube-link')) return;
      const rect = stage.getBoundingClientRect();
      aimLight((event.clientX - rect.left) / rect.width);
    }, { passive: true });
    stage.addEventListener('pointerleave', () => aimLight(.5));
    focus.addEventListener('click', event => {
      const rect = stage.getBoundingClientRect();
      aimLight(event.detail ? (event.clientX - rect.left) / rect.width : .5);
      stage.classList.add('is-focused');
      clearTimeout(focusTimer);
      focusTimer = setTimeout(() => {
        stage.classList.remove('is-focused');
        aimLight(.5);
      }, 1000);
    });
    picker.querySelector('[data-encore]').addEventListener('click', () => {
      clearTimeout(encoreTimer);
      stage.classList.remove('is-encore');
      void stage.offsetWidth;
      stage.classList.add('is-encore');
      encoreTimer = setTimeout(() => stage.classList.remove('is-encore'), 4000);
    });
    focus.hidden = false;
    picker.hidden = false;
  }
  window.addEventListener('scroll', scheduleLighting, { passive: true });
  window.addEventListener('resize', scheduleLighting);
  liveSection.dataset.scrollPreview = '';
  lightCurrentSet();
  applyPlayback();
  previewToggle.hidden = false;
}
if (videoGalleryTrack && !videoGalleryTrack.classList.contains('video-stack')) {
  const videoGalleryCards = [...videoGalleryTrack.querySelectorAll('.video-gallery-card')];
  const videoGalleryDots = [...document.querySelectorAll('.video-gallery-pagination i')];
  let videoGalleryIndex = 0;
  let videoGalleryScrollFrame;
  let videoGalleryTimer;
  let videoGalleryWrapTimer;

  const updateVideoGalleryState = (index) => {
    videoGalleryIndex = (index + videoGalleryCards.length) % videoGalleryCards.length;
    videoGalleryCards.forEach((item, itemIndex) => item.classList.toggle('active', itemIndex === videoGalleryIndex));
    videoGalleryDots.forEach((dot, dotIndex) => dot.classList.toggle('active', dotIndex === videoGalleryIndex));
  };

  const showVideoGalleryCard = (index) => {
    const isLoopJump = index < 0 || index >= videoGalleryCards.length;
    const nextIndex = (index + videoGalleryCards.length) % videoGalleryCards.length;
    updateVideoGalleryState(nextIndex);
    const card = videoGalleryCards[videoGalleryIndex];
    const left = card.offsetLeft - videoGalleryTrack.offsetLeft;

    if (isLoopJump) {
      clearTimeout(videoGalleryWrapTimer);
      videoGalleryTrack.classList.add('is-looping');
      videoGalleryWrapTimer = window.setTimeout(() => {
        videoGalleryTrack.scrollTo({ left, behavior: 'auto' });
        requestAnimationFrame(() => videoGalleryTrack.classList.remove('is-looping'));
      }, 180);
      return;
    }

    videoGalleryTrack.scrollTo({ left, behavior: 'smooth' });
  };

  const startVideoGallery = () => {
    clearInterval(videoGalleryTimer);
    videoGalleryTimer = window.setInterval(() => showVideoGalleryCard(videoGalleryIndex + 1), 9000);
  };

  const moveVideoGallery = (direction) => {
    showVideoGalleryCard(videoGalleryIndex + direction);
    startVideoGallery();
  };

  document.querySelector('.video-gallery-prev').addEventListener('click', () => moveVideoGallery(-1));
  document.querySelector('.video-gallery-next').addEventListener('click', () => moveVideoGallery(1));

  videoGalleryTrack.addEventListener('scroll', () => {
    cancelAnimationFrame(videoGalleryScrollFrame);
    videoGalleryScrollFrame = requestAnimationFrame(() => {
      const currentLeft = videoGalleryTrack.scrollLeft;
      const nearestIndex = videoGalleryCards.reduce((nearest, card, index) => {
        const nearestDistance = Math.abs((videoGalleryCards[nearest].offsetLeft - videoGalleryTrack.offsetLeft) - currentLeft);
        const distance = Math.abs((card.offsetLeft - videoGalleryTrack.offsetLeft) - currentLeft);
        return distance < nearestDistance ? index : nearest;
      }, 0);
      updateVideoGalleryState(nearestIndex);
    });
  }, { passive: true });

  videoGalleryDots.forEach((dot, index) => {
    dot.setAttribute('role', 'button');
    dot.setAttribute('tabindex', '0');
    dot.setAttribute('aria-label', `Show video ${index + 1}`);
    dot.addEventListener('click', () => {
      showVideoGalleryCard(index);
      startVideoGallery();
    });
    dot.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        dot.click();
      }
    });
  });

  videoGalleryTrack.addEventListener('mouseenter', () => clearInterval(videoGalleryTimer));
  videoGalleryTrack.addEventListener('mouseleave', startVideoGallery);
  videoGalleryTrack.addEventListener('touchstart', () => clearInterval(videoGalleryTimer), { passive: true });
  videoGalleryTrack.addEventListener('touchend', startVideoGallery, { passive: true });
  updateVideoGalleryState(0);
  startVideoGallery();
}

const soundcloudTrack = document.querySelector('.soundcloud-track');
if (soundcloudTrack) {
  const soundcloudCards = [...soundcloudTrack.querySelectorAll('.soundcloud-track-card')];
  soundcloudCards.forEach((card) => {
    const player = card.querySelector('iframe');
    const source = player?.getAttribute('src');
    if (source) {
      const compactSource = source
        .replace(/([?&])visual=(?:true|false)/, '$1visual=false')
        .replace(/([?&])show_artwork=(?:true|false)/, '$1show_artwork=true');
      const withVisualMode = compactSource.includes('visual=') ? compactSource : `${compactSource}&visual=false`;
      const withArtwork = withVisualMode.includes('show_artwork=') ? withVisualMode : `${withVisualMode}&show_artwork=true`;
      if (withArtwork !== source) player.setAttribute('src', withArtwork);
    }
  });

  const soundcloudCarousel = soundcloudTrack.closest('.soundcloud-carousel');
  const soundcloudPagination = document.querySelector('.soundcloud-pagination');
  const laneNames = ['Most played', 'Remix archive', 'Deep cuts'];
  const cardsPerLane = Math.ceil(soundcloudCards.length / laneNames.length);
  const laneFragment = document.createDocumentFragment();

  laneNames.forEach((laneName, laneIndex) => {
    const laneCards = soundcloudCards.slice(laneIndex * cardsPerLane, (laneIndex + 1) * cardsPerLane);
    if (!laneCards.length) return;

    const lane = document.createElement('section');
    lane.className = 'soundcloud-lane';
    lane.setAttribute('aria-label', `${laneName} SoundCloud carousel`);
    lane.innerHTML = `
      <div class="soundcloud-lane-heading">
        <h3><span>0${laneIndex + 1}</span>${laneName}</h3>
        <b><span>01</span> / ${String(laneCards.length).padStart(2, '0')}</b>
      </div>
      <div class="soundcloud-lane-body">
        <button class="circle-arrow soundcloud-lane-prev" type="button" aria-label="Previous ${laneName} track">‹</button>
        <div class="soundcloud-lane-track" tabindex="0"></div>
        <button class="circle-arrow soundcloud-lane-next" type="button" aria-label="Next ${laneName} track">›</button>
      </div>`;

    const laneTrack = lane.querySelector('.soundcloud-lane-track');
    const laneCounter = lane.querySelector('.soundcloud-lane-heading b span');
    let laneCardIndex = 0;
    let laneScrollFrame;
    laneCards.forEach((card, cardIndex) => {
      card.classList.toggle('active', cardIndex === 0);
      laneTrack.appendChild(card);
    });

    const updateLane = (nextIndex, scroll = true) => {
      laneCardIndex = (nextIndex + laneCards.length) % laneCards.length;
      laneCards.forEach((card, cardIndex) => card.classList.toggle('active', cardIndex === laneCardIndex));
      laneCounter.textContent = String(laneCardIndex + 1).padStart(2, '0');
      if (scroll) {
        const card = laneCards[laneCardIndex];
        laneTrack.scrollTo({ left: card.offsetLeft - laneTrack.offsetLeft, behavior: 'smooth' });
      }
    };

    lane.querySelector('.soundcloud-lane-prev').addEventListener('click', () => updateLane(laneCardIndex - 1));
    lane.querySelector('.soundcloud-lane-next').addEventListener('click', () => updateLane(laneCardIndex + 1));
    laneCards.forEach((card, cardIndex) => card.addEventListener('focusin', () => updateLane(cardIndex, false)));
    laneTrack.addEventListener('scroll', () => {
      cancelAnimationFrame(laneScrollFrame);
      laneScrollFrame = requestAnimationFrame(() => {
        const currentLeft = laneTrack.scrollLeft;
        const nearestIndex = laneCards.reduce((nearest, card, cardIndex) => {
          const nearestDistance = Math.abs((laneCards[nearest].offsetLeft - laneTrack.offsetLeft) - currentLeft);
          const distance = Math.abs((card.offsetLeft - laneTrack.offsetLeft) - currentLeft);
          return distance < nearestDistance ? cardIndex : nearest;
        }, 0);
        updateLane(nearestIndex, false);
      });
    }, { passive: true });

    laneFragment.appendChild(lane);
  });

  soundcloudCarousel.classList.add('soundcloud-multi');
  soundcloudCarousel.replaceChildren(laneFragment);
  soundcloudPagination?.remove();
}

const aboutGallery = document.querySelector('.about-gallery');
if (aboutGallery) {
  const aboutTrack = aboutGallery.querySelector('.about-photo-track');
  const aboutSlides = [...aboutGallery.querySelectorAll('.about-photo')];
  const aboutNumber = aboutGallery.querySelector('.about-counter span');
  const aboutThumbnailStrip = document.querySelector('.about-thumbnail-strip');
  let aboutIndex = 0;
  let aboutSwipeX = 0;
  const aboutThumbs = aboutSlides.map((slide, index) => {
    const button = document.createElement('button');
    const sourceImage = slide.querySelector('img');
    button.type = 'button';
    button.className = 'about-thumbnail';
    button.setAttribute('aria-label', `Show Instagram photo ${index + 1}`);
    button.innerHTML = `<img src="${sourceImage.src}" alt="">`;
    button.addEventListener('click', () => showAboutPhoto(index));
    aboutThumbnailStrip?.appendChild(button);
    return button;
  });

  const showAboutPhoto = (index) => {
    aboutIndex = (index + aboutSlides.length) % aboutSlides.length;
    const previousIndex = (aboutIndex - 1 + aboutSlides.length) % aboutSlides.length;
    const nextIndex = (aboutIndex + 1) % aboutSlides.length;
    aboutTrack.style.transform = 'none';
    aboutSlides.forEach((slide, slideIndex) => {
      const isActive = slideIndex === aboutIndex;
      slide.classList.toggle('active', isActive);
      slide.classList.toggle('is-preview-prev', slideIndex === previousIndex);
      slide.classList.toggle('is-preview-next', slideIndex === nextIndex);
      slide.setAttribute('aria-hidden', isActive ? 'false' : 'true');
      slide.tabIndex = isActive ? 0 : -1;
    });
    aboutThumbs.forEach((thumb, thumbIndex) => {
      const isActive = thumbIndex === aboutIndex;
      thumb.classList.toggle('active', isActive);
      thumb.setAttribute('aria-current', isActive ? 'true' : 'false');
    });
    const activeThumb = aboutThumbs[aboutIndex];
    if (activeThumb && aboutThumbnailStrip) {
      aboutThumbnailStrip.scrollTo({
        left: activeThumb.offsetLeft - (aboutThumbnailStrip.clientWidth - activeThumb.clientWidth) / 2,
        behavior: 'smooth'
      });
    }
    aboutNumber.textContent = String(aboutIndex + 1).padStart(2, '0');
  };
  aboutGallery.querySelector('.about-prev').addEventListener('click', () => showAboutPhoto(aboutIndex - 1));
  aboutGallery.querySelector('.about-next').addEventListener('click', () => showAboutPhoto(aboutIndex + 1));
  aboutTrack.addEventListener('touchstart', (event) => {
    aboutSwipeX = event.touches[0].clientX;
  }, { passive: true });
  aboutTrack.addEventListener('touchend', (event) => {
    const distance = event.changedTouches[0].clientX - aboutSwipeX;
    if (Math.abs(distance) > 45) showAboutPhoto(aboutIndex + (distance < 0 ? 1 : -1));
  }, { passive: true });
  showAboutPhoto(0);
}


// Scroll remains native, including wheel, touch, browser history and keyboard.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const art = document.querySelector('.sky-art');
  const light = document.querySelector('.sky-light');
  const sections = [...document.querySelectorAll('#album > section')];
  let raf = 0;
  const clamp = v => Math.max(0, Math.min(1, v));
  function paint() {
    raf = 0;
    if (document.body.classList.contains('orbital-active')) return;
    const h = Math.max(1,innerHeight);
    const t = reduce.matches ? 0 : Math.max(0,scrollY / h);
    const boxes = sections.map(el => el.getBoundingClientRect());
    const depth = 1 - Math.exp(-t*.72);
    art.style.transform = 'translate3d('+(-5*depth)+'%,'+(-3*depth)+'%,0) scale('+(1+depth*.34)+') rotate('+(-depth*9)+'deg)';
    art.style.opacity = 1-.67*depth;
    light.style.transform = 'translate3d('+(13*Math.sin(t*1.35))+'%,'+(8*Math.cos(t))+'%,0) rotate('+(t*13)+'deg)';
    sections.forEach((section,i) => {
      const box = boxes[i];
      if (box.bottom < -h*.25 || box.top>h*1.25) return;
      const enter = reduce.matches ? 0 : clamp((box.top/h-.50)/.55);
      const leave = reduce.matches ? 0 : clamp((.33-box.bottom/h)/.44);
      const z = enter*enter;
      const offset = 54*z - 26*leave;
      section.style.setProperty('--flight-y',offset+'px');
      section.style.setProperty('--flight-scale',1-.092*z+.038*leave);
      section.style.setProperty('--flight-alpha',1-.65*z-.68*leave);
      section.style.setProperty('--drift',(i===0 ? Math.min(t,1)*68 : 21*enter-14*leave)+'px');
    });
  }
  function schedule(){ if(!raf) raf=requestAnimationFrame(paint); }
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  window.addEventListener('pageshow',schedule);
  window.addEventListener('load',schedule);
  if (reduce.addEventListener) reduce.addEventListener('change',schedule);
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.querySelector('#album'));
  paint();
})();
