(function () {
  'use strict';

  var WIDE_QUERY = '(min-width: 1200px)';
  var SIDENOTE_GAP = 12;
  var activeCleanup = null;

  function teardown() {
    if (typeof activeCleanup === 'function') {
      activeCleanup();
      activeCleanup = null;
    }
  }

  function scrollToTarget(el) {
    if (!el || typeof el.scrollIntoView !== 'function') return;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'center',
    });
  }

  function init() {
    teardown();

    var footnotesBlock = document.querySelector('.footnotes');
    if (!footnotesBlock) return;

    var article = document.querySelector('article.article') || document.querySelector('article');
    if (!article) return;

    var refs = Array.from(article.querySelectorAll('sup[id^="fnref:"]'));
    if (refs.length === 0) return;

    // Avoid duplicating sidenotes if already mounted on this article
    article.querySelectorAll(':scope > aside.sidenotes').forEach(function (el) {
      el.remove();
    });

    document.body.classList.add('has-sidenotes');

    var contentMap = {};
    footnotesBlock.querySelectorAll('ol > li').forEach(function (li) {
      var clone = li.cloneNode(true);
      clone.querySelectorAll('.reversefootnote').forEach(function (a) { a.remove(); });
      contentMap[li.id] = clone.innerHTML.trim();
    });

    var sidenotesEl = document.createElement('aside');
    sidenotesEl.className = 'sidenotes';
    var sidenoteByRef = new Map();
    var eventBindings = [];
    var activeSup = null;
    var pinnedSup = null;

    function bind(el, type, handler) {
      el.addEventListener(type, handler);
      eventBindings.push([el, type, handler]);
    }

    function setActive(targetSup) {
      if (activeSup === targetSup) return;
      if (activeSup) {
        activeSup.classList.remove('is-active');
        var prevSn = sidenoteByRef.get(activeSup);
        if (prevSn) prevSn.classList.remove('is-active');
      }
      activeSup = targetSup || null;
      if (activeSup) {
        activeSup.classList.add('is-active');
        var nextSn = sidenoteByRef.get(activeSup);
        if (nextSn) nextSn.classList.add('is-active');
      }
    }

    refs.forEach(function (sup, idx) {
      var num = idx + 1;
      var rawId = sup.id.replace(/^fnref:/, '');
      var fnId = 'fn:' + rawId;
      if (!Object.prototype.hasOwnProperty.call(contentMap, fnId)) {
        fnId = 'fn:' + rawId.replace(/:\d+$/, '');
      }
      var content = contentMap[fnId] || '';

      // Force the visible label to the running index, so the badge/sidenote
      // numbering matches even if source id ordering differs.
      var link = sup.querySelector('a');
      if (link) link.textContent = String(num);

      var sn = document.createElement('div');
      sn.className = 'sidenote';
      sn.dataset.ref = sup.id;
      sn.tabIndex = 0;
      sn.innerHTML = '<span class="sidenote-num">' + num + '.</span> ' + content;
      sidenotesEl.appendChild(sn);
      sidenoteByRef.set(sup, sn);

      var onEnterOrFocus = function () {
        if (!window.matchMedia(WIDE_QUERY).matches) return;
        setActive(sup);
      };

      var onLeaveOrBlur = function () {
        if (!window.matchMedia(WIDE_QUERY).matches) return;
        setActive(pinnedSup);
      };

      bind(sn, 'mouseenter', onEnterOrFocus);
      bind(sn, 'mouseleave', onLeaveOrBlur);
      bind(sn, 'focus', onEnterOrFocus);
      bind(sn, 'blur', onLeaveOrBlur);

      bind(sn, 'click', function (e) {
        if (!window.matchMedia(WIDE_QUERY).matches) return;
        if (e.target && e.target.closest && e.target.closest('a')) return;
        pinnedSup = sup;
        setActive(sup);
        scrollToTarget(sup);
      });

      bind(sn, 'keydown', function (e) {
        if (!window.matchMedia(WIDE_QUERY).matches) return;
        if (e.key !== 'Enter' && e.key !== ' ') return;
        if (e.target && e.target.closest && e.target.closest('a')) return;
        e.preventDefault();
        pinnedSup = sup;
        setActive(sup);
        scrollToTarget(sup);
      });

      if (link) {
        bind(link, 'mouseenter', onEnterOrFocus);
        bind(link, 'mouseleave', onLeaveOrBlur);
        bind(link, 'focus', onEnterOrFocus);
        bind(link, 'blur', onLeaveOrBlur);

        bind(link, 'click', function (e) {
          e.preventDefault();
          if (window.matchMedia(WIDE_QUERY).matches) {
            pinnedSup = sup;
            setActive(sup);
            scrollToTarget(sn);
            return;
          }
          openPopup(num, content);
        });
      }
    });

    article.appendChild(sidenotesEl);

    var popup = createPopup();
    document.body.appendChild(popup.root);

    function openPopup(num, html) {
      popup.num.textContent = num + '.';
      popup.content.innerHTML = html;
      popup.root.classList.add('is-open');
      document.body.style.overflow = 'hidden';
    }

    function closePopup() {
      popup.root.classList.remove('is-open');
      document.body.style.overflow = '';
    }

    function onPopupClick(e) {
      if (e.target === popup.root) closePopup();
    }

    function onDocumentClick(e) {
      if (!pinnedSup) return;
      var target = e.target;
      if (target && target.closest && (target.closest('sup[id^="fnref:"]') || target.closest('.sidenote'))) {
        return;
      }
      pinnedSup = null;
      setActive(null);
    }

    function onKeydown(e) {
      if (e.key === 'Escape') {
        if (popup.root.classList.contains('is-open')) {
          closePopup();
        } else if (pinnedSup) {
          pinnedSup = null;
          setActive(null);
        }
      }
    }

    popup.root.addEventListener('click', onPopupClick);
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('keydown', onKeydown);

    var destroyed = false;

    function layoutSidenotes() {
      if (destroyed) return;
      if (!window.matchMedia(WIDE_QUERY).matches) {
        article.style.minHeight = '';
        return;
      }
      article.style.minHeight = '';
      var articleTop = article.getBoundingClientRect().top + window.scrollY;
      var lastBottom = 0;
      refs.forEach(function (sup) {
        var sn = sidenoteByRef.get(sup);
        if (!sn) return;
        var supTop = sup.getBoundingClientRect().top + window.scrollY - articleTop;
        var top = Math.max(supTop, lastBottom + SIDENOTE_GAP);
        sn.style.top = top + 'px';
        lastBottom = top + sn.offsetHeight;
      });
      if (lastBottom > article.offsetHeight) {
        article.style.minHeight = lastBottom + 'px';
      }
    }

    var resizeTimer;
    function scheduleLayout() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(layoutSidenotes, 80);
    }

    window.addEventListener('resize', scheduleLayout);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(layoutSidenotes);
    }
    if (document.readyState === 'complete') {
      layoutSidenotes();
    } else {
      window.addEventListener('load', layoutSidenotes);
    }
    var initialTimer = setTimeout(layoutSidenotes, 300);

    activeCleanup = function () {
      destroyed = true;
      clearTimeout(resizeTimer);
      clearTimeout(initialTimer);
      window.removeEventListener('resize', scheduleLayout);
      window.removeEventListener('load', layoutSidenotes);
      document.removeEventListener('click', onDocumentClick);
      document.removeEventListener('keydown', onKeydown);
      popup.root.removeEventListener('click', onPopupClick);
      eventBindings.forEach(function (entry) {
        entry[0].removeEventListener(entry[1], entry[2]);
      });
      setActive(null);
      pinnedSup = null;
      article.style.minHeight = '';
      closePopup();
      popup.root.remove();
      sidenotesEl.remove();
      document.body.classList.remove('has-sidenotes');
    };
  }

  function createPopup() {
    var root = document.createElement('div');
    root.className = 'fn-popup';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.innerHTML =
      '<div class="fn-popup-card">' +
      '  <span class="fn-popup-num"></span>' +
      '  <div class="fn-popup-content"></div>' +
      '</div>';
    return {
      root: root,
      num: root.querySelector('.fn-popup-num'),
      content: root.querySelector('.fn-popup-content')
    };
  }

  document.addEventListener('astro:before-swap', teardown);
  document.addEventListener('astro:page-load', init);

  if (document.readyState !== 'loading') {
    init();
  }
})();
