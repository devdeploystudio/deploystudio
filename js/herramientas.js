/* herramientas.js · resalta la última palabra del título y suma a Tabi (solo decoración) */
(function () {
  'use strict';
  var h1 = document.querySelector('.dash-hero h1, .legal-main h1');
  if (h1 && !h1.querySelector('.hm-mk')) {
    // última palabra del primer texto del título
    var nodes = Array.prototype.filter.call(h1.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); });
    var tn = nodes[nodes.length - 1];
    if (tn) {
      var m = tn.textContent.match(/^([\s\S]*?)([^\s.]+)([\s.?!:]*)$/);
      if (m) {
        var mk = document.createElement('mark'); mk.className = 'hm-mk'; mk.textContent = m[2];
        var frag = document.createDocumentFragment();
        if (m[1]) frag.appendChild(document.createTextNode(m[1]));
        frag.appendChild(mk);
        if (m[3]) frag.appendChild(document.createTextNode(m[3]));
        tn.parentNode.replaceChild(frag, tn);
      }
    }
  }
  var host = document.querySelector('.dash-hero, .legal-main');
  if (host && !host.querySelector('.dg-tabi, .hm-tabi')) {
    var path = location.pathname, pose = /login/.test(path) ? 'saludar' : /legal|privacidad|terminos/.test(path) ? 'sentado' : 'tocar';
    var img = document.createElement('img'); img.className = 'hm-tabi'; img.alt = ''; img.src = '/img/tabi/' + pose + '.webp'; img.width = 92; img.height = 96;
    host.insertBefore(img, host.firstChild);
  }
})();
