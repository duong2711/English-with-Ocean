/* LDD selective VFX: subtle entrance motion; respects reduced-motion and avoids layout-critical nodes */
(()=>{if(!('IntersectionObserver' in window)||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const selectors='.folder-card,.news-sentence-card,.thcs-translate-card,.kid-topic-card,.roadmap-day-card,.ielts-compare-card,.ielts-type-card,.admin-contact-card,.ldd-entertainment-root-card,.loto-pick-card';
 const apply=()=>{document.querySelectorAll(selectors).forEach(el=>{if(el.dataset.lddVfxSeen)return;el.dataset.lddVfxSeen='1';el.classList.add('ldd-vfx-reveal');observer.observe(el);});};
 const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('ldd-vfx-visible');observer.unobserve(e.target);}}),{threshold:.08});
 apply();new MutationObserver(apply).observe(document.body,{childList:true,subtree:true});
 document.addEventListener('click',e=>{const b=e.target.closest('button:not(:disabled)');if(b&&b.matches('.kid-btn-primary,.loto-action-btn,.news-translate-submit-btn,.news-quiz-submit-btn,.vocab-weekly-start-btn')){b.classList.remove('ldd-vfx-pop');void b.offsetWidth;b.classList.add('ldd-vfx-pop');}},true);
})();