/* PACT craft layer: login helpers, live permit preview, scroll reveal, shortcuts */
(function(){
  if(typeof document === "undefined") return;
  function ready(fn){ if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn(); }
  function $(s, r){ return (r || document).querySelector(s); }
  function $$(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function inr(n){ return "\u20b9" + Number(n || 0).toLocaleString("en-IN"); }

  function enhanceLogin(){
    var pick = document.getElementById("auth-pick");
    if(pick && !pick.getAttribute("data-craft")){
      pick.setAttribute("data-craft", "1");
      $$(".role", pick).forEach(function(b){
        if(!$(".go", b)){
          var g = document.createElement("span"); g.className = "go"; g.textContent = "Use this account";
          b.appendChild(g);
        }
      });
    }
    var access = $(".access");
    if(access && !access.getAttribute("data-craft")){
      access.setAttribute("data-craft", "1");
      $$(".row2", access).forEach(function(row, i){
        var role = i === 0 ? "parent" : "student";
        var code = i === 0 ? "1200" : "4821";
        var b = document.createElement("button"); b.className = "use"; b.type = "button"; b.textContent = "Sign in";
        b.setAttribute("aria-label", "Sign in as " + (i === 0 ? "Ramesh" : "Riya"));
        b.addEventListener("click", function(){
          pickRole(role);
          var inp = document.getElementById("auth-input");
          if(inp){ inp.value = code; inp.focus(); }
        });
        row.appendChild(b);
      });
    }
    var input = document.getElementById("auth-input");
    if(input && !input.getAttribute("data-craft")){
      input.setAttribute("data-craft", "1");
      input.addEventListener("input", function(){
        input.value = input.value.replace(/[^0-9]/g, "").slice(0, 4);
        input.classList.remove("shake");
        var err = document.getElementById("auth-err"); if(err) err.classList.remove("show");
      });
    }
  }
  var origVerify = window.verifyCode;
  if(origVerify && !origVerify._craft){
    var wrapped = function(){
      var input = document.getElementById("auth-input"), err = document.getElementById("auth-err");
      origVerify.apply(this, arguments);
      if(err && err.textContent){
        err.classList.remove("show");
        void err.offsetWidth;
        err.classList.add("show");
        if(input){ input.classList.remove("shake"); void input.offsetWidth; input.classList.add("shake"); if(input.select) input.select(); }
      } else if(err && input){
        err.classList.remove("show"); input.classList.remove("shake");
      }
    };
    wrapped._craft = true;
    window.verifyCode = wrapped;
  }

  function previewHTML(){
    var b = Number(($("#p-budget") || {}).value || 0);
    var c = Number(($("#p-cap") || {}).value || 0);
    var a = Number(($("#p-auto") || {}).value || 0);
    var lines = [];
    if(b && a && c && a > c){
      lines.push('<div class="row"><span class="dotmark"></span><span class="bad">The auto limit is higher than the cap. Lower it to ' + inr(c) + ' or less.</span></div>');
    } else {
      if(a > 0) lines.push('<div class="row"><span class="dotmark"></span><span>Up to <b>' + inr(a) + '</b>: the assistant pays alone, inside the rules.</span></div>');
      if(c > a) lines.push('<div class="row"><span class="dotmark"></span><span>From <b>' + inr(a + 1) + '</b> to <b>' + inr(c) + '</b>: Riya can ask, and you get one yes or no.</span></div>');
      if(b && b <= a) lines.push('<div class="row"><span class="dotmark"></span><span class="warn">Your whole budget is under the auto limit. Raise the budget or lower the auto limit.</span></div>');
    }
    lines.push('<div class="row"><span class="dotmark"></span><span>Above <b>' + inr(c) + '</b>: never paid. PACT says no for you.</span></div>');
    return '<div class="pact-preview" id="permit-preview" aria-live="polite">' + lines.join("") + '</div>';
  }
  function enhancePermit(){
    var budget = $("#p-budget");
    if(!budget || budget.getAttribute("data-craft")) return;
    budget.setAttribute("data-craft", "1");
    var fields = [$("#p-budget"), $("#p-cap"), $("#p-auto")];
    var anchor = fields[2] && fields[2].closest(".field");
    if(anchor && anchor.parentNode){
      anchor.parentNode.insertBefore(document.createRange().createContextualFragment(previewHTML()), anchor);
    }
    fields.forEach(function(f){
      if(!f) return;
      f.addEventListener("input", function(){
        var pv = $("#permit-preview");
        if(pv){ pv.outerHTML = previewHTML(); }
        var save = $$("button", $("#view")).filter(function(x){ return x.textContent.trim() === "Save rules"; })[0];
        if(save){
          var d = $(".pact-dirty", save.parentNode) || (function(){ var s = document.createElement("span"); s.className = "pact-dirty"; s.textContent = "Unsaved changes"; save.parentNode.insertBefore(s, save.nextSibling); return s; })();
          d.classList.add("on");
        }
      });
    });
  }
  var origRender = window.render;
  if(origRender && !origRender._craft){
    var r2 = function(){
      origRender.apply(this, arguments);
      try { enhancePermit(); } catch(e){}
    };
    r2._craft = true;
    window.render = r2;
  }

  function reveal(){
    var nav = $(".nav");
    if(nav){
      var onScroll = function(){ nav.classList.toggle("stuck", window.scrollY > 12); };
      window.addEventListener("scroll", onScroll, { passive:true }); onScroll();
    }
    if(!("IntersectionObserver" in window)) return;
    var targets = $$("#s-landing .sect h2, #s-landing .sect .lead, #s-landing .stat, #s-landing .tile");
    targets.forEach(function(t, i){
      if(t.closest && t.closest(".pact-reveal")) return;
      t.classList.add("pact-reveal");
      t.style.animationDelay = ((i % 4) * 45) + "ms";
    });
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold:0.12, rootMargin:"0px 0px -6% 0px" });
    targets.forEach(function(t){ io.observe(t); });
  }

  document.addEventListener("keydown", function(e){
    if(e.key === "/" && !/input|textarea/i.test((e.target && e.target.tagName) || "")){
      var inp = document.getElementById("inp") || document.getElementById("home-ask");
      if(inp){ e.preventDefault(); inp.focus(); }
    }
  });
  var clockTimer = null;
  function refreshClock(){
    if(clockTimer) return;
    clockTimer = setInterval(function(){
      var w = document.getElementById("when");
      if(w && typeof today === "function") w.textContent = today() + ", " + clock();
    }, 20000);
  }

  ready(function(){
    enhanceLogin();
    enhancePermit();
    reveal();
    refreshClock();
    var mo = new MutationObserver(function(){
      enhanceLogin();
      enhancePermit();
    });
    try { mo.observe(document.body, { childList:true, subtree:true }); } catch(e){}
  });
})();
