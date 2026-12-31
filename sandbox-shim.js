/* Loaded first: makes storage and history safe inside an opaque-origin iframe. */
(function () {
  "use strict";

  var usable = false;
  try {
    var probe = "__perihive_probe";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    usable = true;
  } catch (err) {
    usable = false;
  }

  if (!usable) {
    var data = Object.create(null);
    var memory = {
      getItem: function (key) {
        return key in data ? data[key] : null;
      },
      setItem: function (key, value) {
        data[key] = String(value);
      },
      removeItem: function (key) {
        delete data[key];
      },
      clear: function () {
        data = Object.create(null);
      },
      key: function (index) {
        return Object.keys(data)[index] || null;
      },
      get length() {
        return Object.keys(data).length;
      }
    };
    try {
      Object.defineProperty(window, "localStorage", {
        value: memory,
        configurable: true,
        writable: true
      });
    } catch (err) {
      window.__memoryStorage = memory;
    }
  }

  ["pushState", "replaceState"].forEach(function (name) {
    var original = window.history && window.history[name];
    if (!original) return;
    try {
      window.history[name] = function () {
        try {
          return original.apply(window.history, arguments);
        } catch (err) {
          return undefined;
        }
      };
    } catch (err) {
      /* history is read-only here, nothing to guard */
    }
  });
})();
