// Polyfill Web APIs for React Native / Hermes runtime
// This must be loaded before any other module via Metro's getPolyfills
// React Native 0.81.x references these during initialization

// --- DOMException ---
if (typeof global.DOMException === 'undefined') {
  global.DOMException = Error;
}
if (typeof globalThis.DOMException === 'undefined') {
  globalThis.DOMException = Error;
}

// --- PerformanceEntry ---
if (typeof global.PerformanceEntry === 'undefined') {
  var PerformanceEntry = function(init) {
    this._name = (init && init.name) || '';
    this._entryType = (init && init.entryType) || '';
    this._startTime = (init && init.startTime) || 0;
    this._duration = (init && init.duration) || 0;
  };

  Object.defineProperty(PerformanceEntry.prototype, 'name', {
    get: function() { return this._name; },
    configurable: true,
    enumerable: true
  });

  Object.defineProperty(PerformanceEntry.prototype, 'entryType', {
    get: function() { return this._entryType; },
    configurable: true,
    enumerable: true
  });

  Object.defineProperty(PerformanceEntry.prototype, 'startTime', {
    get: function() { return this._startTime; },
    configurable: true,
    enumerable: true
  });

  Object.defineProperty(PerformanceEntry.prototype, 'duration', {
    get: function() { return this._duration; },
    configurable: true,
    enumerable: true
  });

  PerformanceEntry.prototype.toJSON = function() {
    return {
      name: this._name,
      entryType: this._entryType,
      startTime: this._startTime,
      duration: this._duration
    };
  };

  global.PerformanceEntry = PerformanceEntry;
  globalThis.PerformanceEntry = PerformanceEntry;
}

// --- PerformanceObserver ---
if (typeof global.PerformanceObserver === 'undefined') {
  var PerformanceObserver = function(callback) {
    this._callback = callback;
  };

  PerformanceObserver.prototype.observe = function() {};
  PerformanceObserver.prototype.disconnect = function() {};
  PerformanceObserver.prototype.takeRecords = function() { return []; };
  PerformanceObserver.supportedEntryTypes = [];

  global.PerformanceObserver = PerformanceObserver;
  globalThis.PerformanceObserver = PerformanceObserver;
}

// --- Event ---
if (typeof global.Event === 'undefined') {
  var Event = function(type, options) {
    this.type = type;
    this.bubbles = (options && options.bubbles) || false;
    this.cancelable = (options && options.cancelable) || false;
    this.defaultPrevented = false;
    this.timeStamp = Date.now();
  };

  Event.prototype.preventDefault = function() { this.defaultPrevented = true; };
  Event.prototype.stopPropagation = function() {};
  Event.prototype.stopImmediatePropagation = function() {};

  global.Event = Event;
  globalThis.Event = Event;
}

// --- EventTarget ---
if (typeof global.EventTarget === 'undefined') {
  var EventTarget = function() {
    this._listeners = {};
  };

  EventTarget.prototype.addEventListener = function(type, listener) {
    if (!this._listeners[type]) this._listeners[type] = [];
    this._listeners[type].push(listener);
  };

  EventTarget.prototype.removeEventListener = function(type, listener) {
    if (!this._listeners[type]) return;
    this._listeners[type] = this._listeners[type].filter(function(l) { return l !== listener; });
  };

  EventTarget.prototype.dispatchEvent = function(event) {
    if (!this._listeners[event.type]) return true;
    var listeners = this._listeners[event.type];
    for (var i = 0; i < listeners.length; i++) {
      listeners[i](event);
    }
    return !event.defaultPrevented;
  };

  global.EventTarget = EventTarget;
  globalThis.EventTarget = EventTarget;
}
