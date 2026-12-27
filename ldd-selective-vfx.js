/* LDD selective VFX: subtle entrance motion; respects reduced-motion and avoids layout-critical nodes */
(()=>{if(!('IntersectionObserver' in window)||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const selectors='.folder-card,.news-sentence-card,.thcs-translate-card,.kid-topic-card,.roadmap-day-card,.ielts-compare-card,.ielts-type-card,.admin-contact-card,.ldd-entertainment-root-card,.loto-pick-card';
 const enhance=el=>{if(el.dataset.lddVfxSeen)return;el.dataset.lddVfxSeen='1';el.classList.add('ldd-vfx-reveal');observer.observe(el);};
 const apply=root=>{
   if(root.nodeType===1&&root.matches(selectors))enhance(root);
   if(root.querySelectorAll)root.querySelectorAll(selectors).forEach(enhance);
 };
 const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('ldd-vfx-visible');observer.unobserve(e.target);}}),{threshold:.08});
 // One initial scan; subsequently inspect the changed branches only.
 apply(document);
 new MutationObserver(records=>{
   const roots=new Set();
   for(const record of records){
     if(record.target.nodeType===1&&record.target.isConnected&&record.target.matches(selectors))enhance(record.target);
     for(const node of record.addedNodes)if(node.nodeType===1&&node.isConnected)roots.add(node);
   }
   for(const root of roots){
     let parent=root.parentElement;
     while(parent&&!roots.has(parent))parent=parent.parentElement;
     if(!parent)apply(root);
   }
 }).observe(document.body,{childList:true,subtree:true});
 document.addEventListener('click',e=>{const b=e.target.closest('button:not(:disabled)');if(b&&b.matches('.kid-btn-primary,.loto-action-btn,.news-translate-submit-btn,.news-quiz-submit-btn,.vocab-weekly-start-btn')){b.classList.remove('ldd-vfx-pop');void b.offsetWidth;b.classList.add('ldd-vfx-pop');}},true);
})();