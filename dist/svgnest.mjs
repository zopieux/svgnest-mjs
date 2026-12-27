var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toBinary = Uint8Array.fromBase64 || /* @__PURE__ */ (() => {
  var table = new Uint8Array(128);
  for (var i = 0; i < 64; i++) table[i < 26 ? i + 65 : i < 52 ? i + 71 : i < 62 ? i - 4 : i * 4 - 205] = i;
  return (base64) => {
    var n = base64.length, bytes = new Uint8Array((n - (base64[n - 1] == "=") - (base64[n - 2] == "=")) * 3 / 4 | 0);
    for (var i2 = 0, j = 0; i2 < n; ) {
      var c0 = table[base64.charCodeAt(i2++)], c1 = table[base64.charCodeAt(i2++)];
      var c2 = table[base64.charCodeAt(i2++)], c3 = table[base64.charCodeAt(i2++)];
      bytes[j++] = c0 << 2 | c1 >> 4;
      bytes[j++] = c1 << 4 | c2 >> 2;
      bytes[j++] = c2 << 6 | c3;
    }
    return bytes;
  };
})();

// node_modules/svgpath/lib/path_parse.js
var require_path_parse = __commonJS({
  "node_modules/svgpath/lib/path_parse.js"(exports, module) {
    "use strict";
    var paramCounts = { a: 7, c: 6, h: 1, l: 2, m: 2, r: 4, q: 4, s: 4, t: 2, v: 1, z: 0 };
    var SPECIAL_SPACES = [
      5760,
      6158,
      8192,
      8193,
      8194,
      8195,
      8196,
      8197,
      8198,
      8199,
      8200,
      8201,
      8202,
      8239,
      8287,
      12288,
      65279
    ];
    function isSpace(ch) {
      return ch === 10 || ch === 13 || ch === 8232 || ch === 8233 || // Line terminators
      // White spaces
      ch === 32 || ch === 9 || ch === 11 || ch === 12 || ch === 160 || ch >= 5760 && SPECIAL_SPACES.indexOf(ch) >= 0;
    }
    function isCommand(code) {
      switch (code | 32) {
        case 109:
        case 122:
        case 108:
        case 104:
        case 118:
        case 99:
        case 115:
        case 113:
        case 116:
        case 97:
        case 114:
          return true;
      }
      return false;
    }
    function isArc(code) {
      return (code | 32) === 97;
    }
    function isDigit(code) {
      return code >= 48 && code <= 57;
    }
    function isDigitStart(code) {
      return code >= 48 && code <= 57 || /* 0..9 */
      code === 43 || /* + */
      code === 45 || /* - */
      code === 46;
    }
    function State(path) {
      this.index = 0;
      this.path = path;
      this.max = path.length;
      this.result = [];
      this.param = 0;
      this.err = "";
      this.segmentStart = 0;
      this.data = [];
    }
    function skipSpaces(state) {
      while (state.index < state.max && isSpace(state.path.charCodeAt(state.index))) {
        state.index++;
      }
    }
    function scanFlag(state) {
      var ch = state.path.charCodeAt(state.index);
      if (ch === 48) {
        state.param = 0;
        state.index++;
        return;
      }
      if (ch === 49) {
        state.param = 1;
        state.index++;
        return;
      }
      state.err = "SvgPath: arc flag can be 0 or 1 only (at pos " + state.index + ")";
    }
    function scanParam(state) {
      var start = state.index, index = start, max = state.max, zeroFirst = false, hasCeiling = false, hasDecimal = false, hasDot = false, ch;
      if (index >= max) {
        state.err = "SvgPath: missed param (at pos " + index + ")";
        return;
      }
      ch = state.path.charCodeAt(index);
      if (ch === 43 || ch === 45) {
        index++;
        ch = index < max ? state.path.charCodeAt(index) : 0;
      }
      if (!isDigit(ch) && ch !== 46) {
        state.err = "SvgPath: param should start with 0..9 or `.` (at pos " + index + ")";
        return;
      }
      if (ch !== 46) {
        zeroFirst = ch === 48;
        index++;
        ch = index < max ? state.path.charCodeAt(index) : 0;
        if (zeroFirst && index < max) {
          if (ch && isDigit(ch)) {
            state.err = "SvgPath: numbers started with `0` such as `09` are illegal (at pos " + start + ")";
            return;
          }
        }
        while (index < max && isDigit(state.path.charCodeAt(index))) {
          index++;
          hasCeiling = true;
        }
        ch = index < max ? state.path.charCodeAt(index) : 0;
      }
      if (ch === 46) {
        hasDot = true;
        index++;
        while (isDigit(state.path.charCodeAt(index))) {
          index++;
          hasDecimal = true;
        }
        ch = index < max ? state.path.charCodeAt(index) : 0;
      }
      if (ch === 101 || ch === 69) {
        if (hasDot && !hasCeiling && !hasDecimal) {
          state.err = "SvgPath: invalid float exponent (at pos " + index + ")";
          return;
        }
        index++;
        ch = index < max ? state.path.charCodeAt(index) : 0;
        if (ch === 43 || ch === 45) {
          index++;
        }
        if (index < max && isDigit(state.path.charCodeAt(index))) {
          while (index < max && isDigit(state.path.charCodeAt(index))) {
            index++;
          }
        } else {
          state.err = "SvgPath: invalid float exponent (at pos " + index + ")";
          return;
        }
      }
      state.index = index;
      state.param = parseFloat(state.path.slice(start, index)) + 0;
    }
    function finalizeSegment(state) {
      var cmd, cmdLC;
      cmd = state.path[state.segmentStart];
      cmdLC = cmd.toLowerCase();
      var params = state.data;
      if (cmdLC === "m" && params.length > 2) {
        state.result.push([cmd, params[0], params[1]]);
        params = params.slice(2);
        cmdLC = "l";
        cmd = cmd === "m" ? "l" : "L";
      }
      if (cmdLC === "r") {
        state.result.push([cmd].concat(params));
      } else {
        while (params.length >= paramCounts[cmdLC]) {
          state.result.push([cmd].concat(params.splice(0, paramCounts[cmdLC])));
          if (!paramCounts[cmdLC]) {
            break;
          }
        }
      }
    }
    function scanSegment(state) {
      var max = state.max, cmdCode, is_arc, comma_found, need_params, i;
      state.segmentStart = state.index;
      cmdCode = state.path.charCodeAt(state.index);
      is_arc = isArc(cmdCode);
      if (!isCommand(cmdCode)) {
        state.err = "SvgPath: bad command " + state.path[state.index] + " (at pos " + state.index + ")";
        return;
      }
      need_params = paramCounts[state.path[state.index].toLowerCase()];
      state.index++;
      skipSpaces(state);
      state.data = [];
      if (!need_params) {
        finalizeSegment(state);
        return;
      }
      comma_found = false;
      for (; ; ) {
        for (i = need_params; i > 0; i--) {
          if (is_arc && (i === 3 || i === 4)) scanFlag(state);
          else scanParam(state);
          if (state.err.length) {
            finalizeSegment(state);
            return;
          }
          state.data.push(state.param);
          skipSpaces(state);
          comma_found = false;
          if (state.index < max && state.path.charCodeAt(state.index) === 44) {
            state.index++;
            skipSpaces(state);
            comma_found = true;
          }
        }
        if (comma_found) {
          continue;
        }
        if (state.index >= state.max) {
          break;
        }
        if (!isDigitStart(state.path.charCodeAt(state.index))) {
          break;
        }
      }
      finalizeSegment(state);
    }
    module.exports = function pathParse(svgPath) {
      var state = new State(svgPath);
      var max = state.max;
      skipSpaces(state);
      while (state.index < max && !state.err.length) {
        scanSegment(state);
      }
      if (state.result.length) {
        if ("mM".indexOf(state.result[0][0]) < 0) {
          state.err = "SvgPath: string should start with `M` or `m`";
          state.result = [];
        } else {
          state.result[0][0] = "M";
        }
      }
      return {
        err: state.err,
        segments: state.result
      };
    };
  }
});

// node_modules/svgpath/lib/matrix.js
var require_matrix = __commonJS({
  "node_modules/svgpath/lib/matrix.js"(exports, module) {
    "use strict";
    function combine(m1, m2) {
      return [
        m1[0] * m2[0] + m1[2] * m2[1],
        m1[1] * m2[0] + m1[3] * m2[1],
        m1[0] * m2[2] + m1[2] * m2[3],
        m1[1] * m2[2] + m1[3] * m2[3],
        m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
        m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
      ];
    }
    function Matrix2() {
      if (!(this instanceof Matrix2)) {
        return new Matrix2();
      }
      this.queue = [];
      this.cache = null;
    }
    Matrix2.prototype.matrix = function(m) {
      if (m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0) {
        return this;
      }
      this.cache = null;
      this.queue.push(m);
      return this;
    };
    Matrix2.prototype.translate = function(tx, ty) {
      if (tx !== 0 || ty !== 0) {
        this.cache = null;
        this.queue.push([1, 0, 0, 1, tx, ty]);
      }
      return this;
    };
    Matrix2.prototype.scale = function(sx, sy) {
      if (sx !== 1 || sy !== 1) {
        this.cache = null;
        this.queue.push([sx, 0, 0, sy, 0, 0]);
      }
      return this;
    };
    Matrix2.prototype.rotate = function(angle, rx, ry) {
      var rad, cos, sin;
      if (angle !== 0) {
        this.translate(rx, ry);
        rad = angle * Math.PI / 180;
        cos = Math.cos(rad);
        sin = Math.sin(rad);
        this.queue.push([cos, sin, -sin, cos, 0, 0]);
        this.cache = null;
        this.translate(-rx, -ry);
      }
      return this;
    };
    Matrix2.prototype.skewX = function(angle) {
      if (angle !== 0) {
        this.cache = null;
        this.queue.push([1, 0, Math.tan(angle * Math.PI / 180), 1, 0, 0]);
      }
      return this;
    };
    Matrix2.prototype.skewY = function(angle) {
      if (angle !== 0) {
        this.cache = null;
        this.queue.push([1, Math.tan(angle * Math.PI / 180), 0, 1, 0, 0]);
      }
      return this;
    };
    Matrix2.prototype.toArray = function() {
      if (this.cache) {
        return this.cache;
      }
      if (!this.queue.length) {
        this.cache = [1, 0, 0, 1, 0, 0];
        return this.cache;
      }
      this.cache = this.queue[0];
      if (this.queue.length === 1) {
        return this.cache;
      }
      for (var i = 1; i < this.queue.length; i++) {
        this.cache = combine(this.cache, this.queue[i]);
      }
      return this.cache;
    };
    Matrix2.prototype.calc = function(x, y, isRelative) {
      var m;
      if (!this.queue.length) {
        return [x, y];
      }
      if (!this.cache) {
        this.cache = this.toArray();
      }
      m = this.cache;
      return [
        x * m[0] + y * m[2] + (isRelative ? 0 : m[4]),
        x * m[1] + y * m[3] + (isRelative ? 0 : m[5])
      ];
    };
    module.exports = Matrix2;
  }
});

// node_modules/svgpath/lib/transform_parse.js
var require_transform_parse = __commonJS({
  "node_modules/svgpath/lib/transform_parse.js"(exports, module) {
    "use strict";
    var Matrix2 = require_matrix();
    var operations = {
      matrix: true,
      scale: true,
      rotate: true,
      translate: true,
      skewX: true,
      skewY: true
    };
    var CMD_SPLIT_RE = /\s*(matrix|translate|scale|rotate|skewX|skewY)\s*\(\s*(.+?)\s*\)[\s,]*/;
    var PARAMS_SPLIT_RE = /[\s,]+/;
    module.exports = function transformParse(transformString) {
      var matrix = new Matrix2();
      var cmd, params;
      transformString.split(CMD_SPLIT_RE).forEach(function(item) {
        if (!item.length) {
          return;
        }
        if (typeof operations[item] !== "undefined") {
          cmd = item;
          return;
        }
        params = item.split(PARAMS_SPLIT_RE).map(function(i) {
          return +i || 0;
        });
        switch (cmd) {
          case "matrix":
            if (params.length === 6) {
              matrix.matrix(params);
            }
            return;
          case "scale":
            if (params.length === 1) {
              matrix.scale(params[0], params[0]);
            } else if (params.length === 2) {
              matrix.scale(params[0], params[1]);
            }
            return;
          case "rotate":
            if (params.length === 1) {
              matrix.rotate(params[0], 0, 0);
            } else if (params.length === 3) {
              matrix.rotate(params[0], params[1], params[2]);
            }
            return;
          case "translate":
            if (params.length === 1) {
              matrix.translate(params[0], 0);
            } else if (params.length === 2) {
              matrix.translate(params[0], params[1]);
            }
            return;
          case "skewX":
            if (params.length === 1) {
              matrix.skewX(params[0]);
            }
            return;
          case "skewY":
            if (params.length === 1) {
              matrix.skewY(params[0]);
            }
            return;
        }
      });
      return matrix;
    };
  }
});

// node_modules/svgpath/lib/a2c.js
var require_a2c = __commonJS({
  "node_modules/svgpath/lib/a2c.js"(exports, module) {
    "use strict";
    var TAU = Math.PI * 2;
    function unit_vector_angle(ux, uy, vx, vy) {
      var sign = ux * vy - uy * vx < 0 ? -1 : 1;
      var dot = ux * vx + uy * vy;
      if (dot > 1) {
        dot = 1;
      }
      if (dot < -1) {
        dot = -1;
      }
      return sign * Math.acos(dot);
    }
    function get_arc_center(x1, y1, x2, y2, fa, fs, rx, ry, sin_phi, cos_phi) {
      var x1p = cos_phi * (x1 - x2) / 2 + sin_phi * (y1 - y2) / 2;
      var y1p = -sin_phi * (x1 - x2) / 2 + cos_phi * (y1 - y2) / 2;
      var rx_sq = rx * rx;
      var ry_sq = ry * ry;
      var x1p_sq = x1p * x1p;
      var y1p_sq = y1p * y1p;
      var radicant = rx_sq * ry_sq - rx_sq * y1p_sq - ry_sq * x1p_sq;
      if (radicant < 0) {
        radicant = 0;
      }
      radicant /= rx_sq * y1p_sq + ry_sq * x1p_sq;
      radicant = Math.sqrt(radicant) * (fa === fs ? -1 : 1);
      var cxp = radicant * rx / ry * y1p;
      var cyp = radicant * -ry / rx * x1p;
      var cx = cos_phi * cxp - sin_phi * cyp + (x1 + x2) / 2;
      var cy = sin_phi * cxp + cos_phi * cyp + (y1 + y2) / 2;
      var v1x = (x1p - cxp) / rx;
      var v1y = (y1p - cyp) / ry;
      var v2x = (-x1p - cxp) / rx;
      var v2y = (-y1p - cyp) / ry;
      var theta1 = unit_vector_angle(1, 0, v1x, v1y);
      var delta_theta = unit_vector_angle(v1x, v1y, v2x, v2y);
      if (fs === 0 && delta_theta > 0) {
        delta_theta -= TAU;
      }
      if (fs === 1 && delta_theta < 0) {
        delta_theta += TAU;
      }
      return [cx, cy, theta1, delta_theta];
    }
    function approximate_unit_arc(theta1, delta_theta) {
      var alpha = 4 / 3 * Math.tan(delta_theta / 4);
      var x1 = Math.cos(theta1);
      var y1 = Math.sin(theta1);
      var x2 = Math.cos(theta1 + delta_theta);
      var y2 = Math.sin(theta1 + delta_theta);
      return [x1, y1, x1 - y1 * alpha, y1 + x1 * alpha, x2 + y2 * alpha, y2 - x2 * alpha, x2, y2];
    }
    module.exports = function a2c(x1, y1, x2, y2, fa, fs, rx, ry, phi) {
      var sin_phi = Math.sin(phi * TAU / 360);
      var cos_phi = Math.cos(phi * TAU / 360);
      var x1p = cos_phi * (x1 - x2) / 2 + sin_phi * (y1 - y2) / 2;
      var y1p = -sin_phi * (x1 - x2) / 2 + cos_phi * (y1 - y2) / 2;
      if (x1p === 0 && y1p === 0) {
        return [];
      }
      if (rx === 0 || ry === 0) {
        return [];
      }
      rx = Math.abs(rx);
      ry = Math.abs(ry);
      var lambda = x1p * x1p / (rx * rx) + y1p * y1p / (ry * ry);
      if (lambda > 1) {
        rx *= Math.sqrt(lambda);
        ry *= Math.sqrt(lambda);
      }
      var cc = get_arc_center(x1, y1, x2, y2, fa, fs, rx, ry, sin_phi, cos_phi);
      var result = [];
      var theta1 = cc[2];
      var delta_theta = cc[3];
      var segments = Math.max(Math.ceil(Math.abs(delta_theta) / (TAU / 4)), 1);
      delta_theta /= segments;
      for (var i = 0; i < segments; i++) {
        result.push(approximate_unit_arc(theta1, delta_theta));
        theta1 += delta_theta;
      }
      return result.map(function(curve) {
        for (var i2 = 0; i2 < curve.length; i2 += 2) {
          var x = curve[i2 + 0];
          var y = curve[i2 + 1];
          x *= rx;
          y *= ry;
          var xp = cos_phi * x - sin_phi * y;
          var yp = sin_phi * x + cos_phi * y;
          curve[i2 + 0] = xp + cc[0];
          curve[i2 + 1] = yp + cc[1];
        }
        return curve;
      });
    };
  }
});

// node_modules/svgpath/lib/ellipse.js
var require_ellipse = __commonJS({
  "node_modules/svgpath/lib/ellipse.js"(exports, module) {
    "use strict";
    var epsilon = 1e-10;
    var torad = Math.PI / 180;
    function Ellipse(rx, ry, ax) {
      if (!(this instanceof Ellipse)) {
        return new Ellipse(rx, ry, ax);
      }
      this.rx = rx;
      this.ry = ry;
      this.ax = ax;
    }
    Ellipse.prototype.transform = function(m) {
      var c = Math.cos(this.ax * torad), s = Math.sin(this.ax * torad);
      var ma = [
        this.rx * (m[0] * c + m[2] * s),
        this.rx * (m[1] * c + m[3] * s),
        this.ry * (-m[0] * s + m[2] * c),
        this.ry * (-m[1] * s + m[3] * c)
      ];
      var J = ma[0] * ma[0] + ma[2] * ma[2], K = ma[1] * ma[1] + ma[3] * ma[3];
      var D = ((ma[0] - ma[3]) * (ma[0] - ma[3]) + (ma[2] + ma[1]) * (ma[2] + ma[1])) * ((ma[0] + ma[3]) * (ma[0] + ma[3]) + (ma[2] - ma[1]) * (ma[2] - ma[1]));
      var JK = (J + K) / 2;
      if (D < epsilon * JK) {
        this.rx = this.ry = Math.sqrt(JK);
        this.ax = 0;
        return this;
      }
      var L = ma[0] * ma[1] + ma[2] * ma[3];
      D = Math.sqrt(D);
      var l1 = JK + D / 2, l2 = JK - D / 2;
      this.ax = Math.abs(L) < epsilon && Math.abs(l1 - K) < epsilon ? 90 : Math.atan(
        Math.abs(L) > Math.abs(l1 - K) ? (l1 - J) / L : L / (l1 - K)
      ) * 180 / Math.PI;
      if (this.ax >= 0) {
        this.rx = Math.sqrt(l1);
        this.ry = Math.sqrt(l2);
      } else {
        this.ax += 90;
        this.rx = Math.sqrt(l2);
        this.ry = Math.sqrt(l1);
      }
      return this;
    };
    Ellipse.prototype.isDegenerate = function() {
      return this.rx < epsilon * this.ry || this.ry < epsilon * this.rx;
    };
    module.exports = Ellipse;
  }
});

// node_modules/svgpath/lib/svgpath.js
var require_svgpath = __commonJS({
  "node_modules/svgpath/lib/svgpath.js"(exports, module) {
    "use strict";
    var pathParse = require_path_parse();
    var transformParse = require_transform_parse();
    var matrix = require_matrix();
    var a2c = require_a2c();
    var ellipse = require_ellipse();
    function SvgPath(path) {
      if (!(this instanceof SvgPath)) {
        return new SvgPath(path);
      }
      var pstate = pathParse(path);
      this.segments = pstate.segments;
      this.err = pstate.err;
      this.__stack = [];
    }
    SvgPath.from = function(src) {
      if (typeof src === "string") return new SvgPath(src);
      if (src instanceof SvgPath) {
        var s = new SvgPath("");
        s.err = src.err;
        s.segments = src.segments.map(function(sgm) {
          return sgm.slice();
        });
        s.__stack = src.__stack.map(function(m) {
          return matrix().matrix(m.toArray());
        });
        return s;
      }
      throw new Error("SvgPath.from: invalid param type " + src);
    };
    SvgPath.prototype.__matrix = function(m) {
      var self = this, i;
      if (!m.queue.length) {
        return;
      }
      this.iterate(function(s, index, x, y) {
        var p, result, name, isRelative;
        switch (s[0]) {
          // Process 'assymetric' commands separately
          case "v":
            p = m.calc(0, s[1], true);
            result = p[0] === 0 ? ["v", p[1]] : ["l", p[0], p[1]];
            break;
          case "V":
            p = m.calc(x, s[1], false);
            result = p[0] === m.calc(x, y, false)[0] ? ["V", p[1]] : ["L", p[0], p[1]];
            break;
          case "h":
            p = m.calc(s[1], 0, true);
            result = p[1] === 0 ? ["h", p[0]] : ["l", p[0], p[1]];
            break;
          case "H":
            p = m.calc(s[1], y, false);
            result = p[1] === m.calc(x, y, false)[1] ? ["H", p[0]] : ["L", p[0], p[1]];
            break;
          case "a":
          case "A":
            var ma = m.toArray();
            var e = ellipse(s[1], s[2], s[3]).transform(ma);
            if (ma[0] * ma[3] - ma[1] * ma[2] < 0) {
              s[5] = s[5] ? "0" : "1";
            }
            p = m.calc(s[6], s[7], s[0] === "a");
            if (s[0] === "A" && s[6] === x && s[7] === y || s[0] === "a" && s[6] === 0 && s[7] === 0) {
              result = [s[0] === "a" ? "l" : "L", p[0], p[1]];
              break;
            }
            if (e.isDegenerate()) {
              result = [s[0] === "a" ? "l" : "L", p[0], p[1]];
            } else {
              result = [s[0], e.rx, e.ry, e.ax, s[4], s[5], p[0], p[1]];
            }
            break;
          case "m":
            isRelative = index > 0;
            p = m.calc(s[1], s[2], isRelative);
            result = ["m", p[0], p[1]];
            break;
          default:
            name = s[0];
            result = [name];
            isRelative = name.toLowerCase() === name;
            for (i = 1; i < s.length; i += 2) {
              p = m.calc(s[i], s[i + 1], isRelative);
              result.push(p[0], p[1]);
            }
        }
        self.segments[index] = result;
      }, true);
    };
    SvgPath.prototype.__evaluateStack = function() {
      var m, i;
      if (!this.__stack.length) {
        return;
      }
      if (this.__stack.length === 1) {
        this.__matrix(this.__stack[0]);
        this.__stack = [];
        return;
      }
      m = matrix();
      i = this.__stack.length;
      while (--i >= 0) {
        m.matrix(this.__stack[i].toArray());
      }
      this.__matrix(m);
      this.__stack = [];
    };
    SvgPath.prototype.toString = function() {
      var result = "", prevCmd = "", cmdSkipped = false;
      this.__evaluateStack();
      for (var i = 0, len = this.segments.length; i < len; i++) {
        var segment = this.segments[i];
        var cmd = segment[0];
        if (cmd !== prevCmd || cmd === "m" || cmd === "M") {
          if (cmd === "m" && prevCmd === "z") result += " ";
          result += cmd;
          cmdSkipped = false;
        } else {
          cmdSkipped = true;
        }
        for (var pos = 1; pos < segment.length; pos++) {
          var val = segment[pos];
          if (pos === 1) {
            if (cmdSkipped && val >= 0) result += " ";
          } else if (val >= 0) result += " ";
          result += val;
        }
        prevCmd = cmd;
      }
      return result;
    };
    SvgPath.prototype.translate = function(x, y) {
      this.__stack.push(matrix().translate(x, y || 0));
      return this;
    };
    SvgPath.prototype.scale = function(sx, sy) {
      this.__stack.push(matrix().scale(sx, !sy && sy !== 0 ? sx : sy));
      return this;
    };
    SvgPath.prototype.rotate = function(angle, rx, ry) {
      this.__stack.push(matrix().rotate(angle, rx || 0, ry || 0));
      return this;
    };
    SvgPath.prototype.skewX = function(degrees) {
      this.__stack.push(matrix().skewX(degrees));
      return this;
    };
    SvgPath.prototype.skewY = function(degrees) {
      this.__stack.push(matrix().skewY(degrees));
      return this;
    };
    SvgPath.prototype.matrix = function(m) {
      this.__stack.push(matrix().matrix(m));
      return this;
    };
    SvgPath.prototype.transform = function(transformString) {
      if (!transformString.trim()) {
        return this;
      }
      this.__stack.push(transformParse(transformString));
      return this;
    };
    SvgPath.prototype.round = function(d) {
      var contourStartDeltaX = 0, contourStartDeltaY = 0, deltaX = 0, deltaY = 0, l;
      d = d || 0;
      this.__evaluateStack();
      this.segments.forEach(function(s) {
        var isRelative = s[0].toLowerCase() === s[0];
        switch (s[0]) {
          case "H":
          case "h":
            if (isRelative) {
              s[1] += deltaX;
            }
            deltaX = s[1] - s[1].toFixed(d);
            s[1] = +s[1].toFixed(d);
            return;
          case "V":
          case "v":
            if (isRelative) {
              s[1] += deltaY;
            }
            deltaY = s[1] - s[1].toFixed(d);
            s[1] = +s[1].toFixed(d);
            return;
          case "Z":
          case "z":
            deltaX = contourStartDeltaX;
            deltaY = contourStartDeltaY;
            return;
          case "M":
          case "m":
            if (isRelative) {
              s[1] += deltaX;
              s[2] += deltaY;
            }
            deltaX = s[1] - s[1].toFixed(d);
            deltaY = s[2] - s[2].toFixed(d);
            contourStartDeltaX = deltaX;
            contourStartDeltaY = deltaY;
            s[1] = +s[1].toFixed(d);
            s[2] = +s[2].toFixed(d);
            return;
          case "A":
          case "a":
            if (isRelative) {
              s[6] += deltaX;
              s[7] += deltaY;
            }
            deltaX = s[6] - s[6].toFixed(d);
            deltaY = s[7] - s[7].toFixed(d);
            s[1] = +s[1].toFixed(d);
            s[2] = +s[2].toFixed(d);
            s[3] = +s[3].toFixed(d + 2);
            s[6] = +s[6].toFixed(d);
            s[7] = +s[7].toFixed(d);
            return;
          default:
            l = s.length;
            if (isRelative) {
              s[l - 2] += deltaX;
              s[l - 1] += deltaY;
            }
            deltaX = s[l - 2] - s[l - 2].toFixed(d);
            deltaY = s[l - 1] - s[l - 1].toFixed(d);
            s.forEach(function(val, i) {
              if (!i) {
                return;
              }
              s[i] = +s[i].toFixed(d);
            });
            return;
        }
      });
      return this;
    };
    SvgPath.prototype.iterate = function(iterator, keepLazyStack) {
      var segments = this.segments, replacements = {}, needReplace = false, lastX = 0, lastY = 0, countourStartX = 0, countourStartY = 0;
      var i, j, newSegments;
      if (!keepLazyStack) {
        this.__evaluateStack();
      }
      segments.forEach(function(s, index) {
        var res = iterator(s, index, lastX, lastY);
        if (Array.isArray(res)) {
          replacements[index] = res;
          needReplace = true;
        }
        var isRelative = s[0] === s[0].toLowerCase();
        switch (s[0]) {
          case "m":
          case "M":
            lastX = s[1] + (isRelative ? lastX : 0);
            lastY = s[2] + (isRelative ? lastY : 0);
            countourStartX = lastX;
            countourStartY = lastY;
            return;
          case "h":
          case "H":
            lastX = s[1] + (isRelative ? lastX : 0);
            return;
          case "v":
          case "V":
            lastY = s[1] + (isRelative ? lastY : 0);
            return;
          case "z":
          case "Z":
            lastX = countourStartX;
            lastY = countourStartY;
            return;
          default:
            lastX = s[s.length - 2] + (isRelative ? lastX : 0);
            lastY = s[s.length - 1] + (isRelative ? lastY : 0);
        }
      });
      if (!needReplace) {
        return this;
      }
      newSegments = [];
      for (i = 0; i < segments.length; i++) {
        if (typeof replacements[i] !== "undefined") {
          for (j = 0; j < replacements[i].length; j++) {
            newSegments.push(replacements[i][j]);
          }
        } else {
          newSegments.push(segments[i]);
        }
      }
      this.segments = newSegments;
      return this;
    };
    SvgPath.prototype.abs = function() {
      this.iterate(function(s, index, x, y) {
        var name = s[0], nameUC = name.toUpperCase(), i;
        if (name === nameUC) {
          return;
        }
        s[0] = nameUC;
        switch (name) {
          case "v":
            s[1] += y;
            return;
          case "a":
            s[6] += x;
            s[7] += y;
            return;
          default:
            for (i = 1; i < s.length; i++) {
              s[i] += i % 2 ? x : y;
            }
        }
      }, true);
      return this;
    };
    SvgPath.prototype.rel = function() {
      this.iterate(function(s, index, x, y) {
        var name = s[0], nameLC = name.toLowerCase(), i;
        if (name === nameLC) {
          return;
        }
        if (index === 0 && name === "M") {
          return;
        }
        s[0] = nameLC;
        switch (name) {
          case "V":
            s[1] -= y;
            return;
          case "A":
            s[6] -= x;
            s[7] -= y;
            return;
          default:
            for (i = 1; i < s.length; i++) {
              s[i] -= i % 2 ? x : y;
            }
        }
      }, true);
      return this;
    };
    SvgPath.prototype.unarc = function() {
      this.iterate(function(s, index, x, y) {
        var new_segments, nextX, nextY, result = [], name = s[0];
        if (name !== "A" && name !== "a") {
          return null;
        }
        if (name === "a") {
          nextX = x + s[6];
          nextY = y + s[7];
        } else {
          nextX = s[6];
          nextY = s[7];
        }
        new_segments = a2c(x, y, nextX, nextY, s[4], s[5], s[1], s[2], s[3]);
        if (new_segments.length === 0) {
          return [[s[0] === "a" ? "l" : "L", s[6], s[7]]];
        }
        new_segments.forEach(function(s2) {
          result.push(["C", s2[2], s2[3], s2[4], s2[5], s2[6], s2[7]]);
        });
        return result;
      });
      return this;
    };
    SvgPath.prototype.unshort = function() {
      var segments = this.segments;
      var prevControlX, prevControlY, prevSegment;
      var curControlX, curControlY;
      this.iterate(function(s, idx, x, y) {
        var name = s[0], nameUC = name.toUpperCase(), isRelative;
        if (!idx) {
          return;
        }
        if (nameUC === "T") {
          isRelative = name === "t";
          prevSegment = segments[idx - 1];
          if (prevSegment[0] === "Q") {
            prevControlX = prevSegment[1] - x;
            prevControlY = prevSegment[2] - y;
          } else if (prevSegment[0] === "q") {
            prevControlX = prevSegment[1] - prevSegment[3];
            prevControlY = prevSegment[2] - prevSegment[4];
          } else {
            prevControlX = 0;
            prevControlY = 0;
          }
          curControlX = -prevControlX;
          curControlY = -prevControlY;
          if (!isRelative) {
            curControlX += x;
            curControlY += y;
          }
          segments[idx] = [
            isRelative ? "q" : "Q",
            curControlX,
            curControlY,
            s[1],
            s[2]
          ];
        } else if (nameUC === "S") {
          isRelative = name === "s";
          prevSegment = segments[idx - 1];
          if (prevSegment[0] === "C") {
            prevControlX = prevSegment[3] - x;
            prevControlY = prevSegment[4] - y;
          } else if (prevSegment[0] === "c") {
            prevControlX = prevSegment[3] - prevSegment[5];
            prevControlY = prevSegment[4] - prevSegment[6];
          } else {
            prevControlX = 0;
            prevControlY = 0;
          }
          curControlX = -prevControlX;
          curControlY = -prevControlY;
          if (!isRelative) {
            curControlX += x;
            curControlY += y;
          }
          segments[idx] = [
            isRelative ? "c" : "C",
            curControlX,
            curControlY,
            s[1],
            s[2],
            s[3],
            s[4]
          ];
        }
      });
      return this;
    };
    module.exports = SvgPath;
  }
});

// node_modules/svgpath/index.js
var require_svgpath2 = __commonJS({
  "node_modules/svgpath/index.js"(exports, module) {
    "use strict";
    module.exports = require_svgpath();
  }
});

// src/util/geometry.ts
var TOL = 1e-9;
function _almostEqual(a, b, tolerance) {
  return Math.abs(a - b) < (tolerance ?? TOL);
}
function _withinDistance(p1, p2, distance) {
  const dx = p1.X - p2.X;
  const dy = p1.Y - p2.Y;
  return dx * dx + dy * dy < distance * distance;
}
function _degreesToRadians(angle) {
  return angle * (Math.PI / 180);
}
function _radiansToDegrees(angle) {
  return angle * (180 / Math.PI);
}
function _onSegment(A, B, p) {
  if (_almostEqual(A.X, B.X) && _almostEqual(p.X, A.X)) {
    if (!_almostEqual(p.Y, B.Y) && !_almostEqual(p.Y, A.Y) && p.Y < Math.max(B.Y, A.Y) && p.Y > Math.min(B.Y, A.Y)) {
      return true;
    } else {
      return false;
    }
  }
  if (_almostEqual(A.Y, B.Y) && _almostEqual(p.Y, A.Y)) {
    if (!_almostEqual(p.X, B.X) && !_almostEqual(p.X, A.X) && p.X < Math.max(B.X, A.X) && p.X > Math.min(B.X, A.X)) {
      return true;
    } else {
      return false;
    }
  }
  if (p.X < A.X && p.X < B.X || p.X > A.X && p.X > B.X || p.Y < A.Y && p.Y < B.Y || p.Y > A.Y && p.Y > B.Y) {
    return false;
  }
  if (_almostEqual(p.X, A.X) && _almostEqual(p.Y, A.Y) || _almostEqual(p.X, B.X) && _almostEqual(p.Y, B.Y)) {
    return false;
  }
  const cross = (p.Y - A.Y) * (B.X - A.X) - (p.X - A.X) * (B.Y - A.Y);
  if (Math.abs(cross) > TOL) {
    return false;
  }
  const dot = (p.X - A.X) * (B.X - A.X) + (p.Y - A.Y) * (B.Y - A.Y);
  if (dot < 0 || _almostEqual(dot, 0)) {
    return false;
  }
  const len2 = (B.X - A.X) * (B.X - A.X) + (B.Y - A.Y) * (B.Y - A.Y);
  if (dot > len2 || _almostEqual(dot, len2)) {
    return false;
  }
  return true;
}
var QuadraticBezier = {
  isFlat: function(p1, p2, c1, tol) {
    tol = 4 * tol * tol;
    let ux = 2 * c1.X - p1.X - p2.X;
    ux *= ux;
    let uy = 2 * c1.Y - p1.Y - p2.Y;
    uy *= uy;
    return ux + uy <= tol;
  },
  linearize: function(p1, p2, c1, tol) {
    const finished = [p1];
    const todo = [{ p1, p2, c1 }];
    while (todo.length > 0) {
      const segment = todo[0];
      if (this.isFlat(segment.p1, segment.p2, segment.c1, tol)) {
        finished.push({ X: segment.p2.X, Y: segment.p2.Y });
        todo.shift();
      } else {
        const divided = this.subdivide(segment.p1, segment.p2, segment.c1, 0.5);
        todo.splice(0, 1, divided[0], divided[1]);
      }
    }
    return finished;
  },
  subdivide: function(p1, p2, c1, t) {
    const mid1 = {
      X: p1.X + (c1.X - p1.X) * t,
      Y: p1.Y + (c1.Y - p1.Y) * t
    };
    const mid2 = {
      X: c1.X + (p2.X - c1.X) * t,
      Y: c1.Y + (p2.Y - c1.Y) * t
    };
    const mid3 = {
      X: mid1.X + (mid2.X - mid1.X) * t,
      Y: mid1.Y + (mid2.Y - mid1.Y) * t
    };
    const seg1 = { p1, p2: mid3, c1: mid1 };
    const seg2 = { p1: mid3, p2, c1: mid2 };
    return [seg1, seg2];
  }
};
var CubicBezier = {
  isFlat: function(p1, p2, c1, c2, tol) {
    tol = 16 * tol * tol;
    let ux = 3 * c1.X - 2 * p1.X - p2.X;
    ux *= ux;
    let uy = 3 * c1.Y - 2 * p1.Y - p2.Y;
    uy *= uy;
    let vx = 3 * c2.X - 2 * p2.X - p1.X;
    vx *= vx;
    let vy = 3 * c2.Y - 2 * p2.Y - p1.Y;
    vy *= vy;
    if (ux < vx) {
      ux = vx;
    }
    if (uy < vy) {
      uy = vy;
    }
    return ux + uy <= tol;
  },
  linearize: function(p1, p2, c1, c2, tol) {
    const finished = [p1];
    const todo = [{ p1, p2, c1, c2 }];
    while (todo.length > 0) {
      const segment = todo[0];
      if (this.isFlat(segment.p1, segment.p2, segment.c1, segment.c2, tol)) {
        finished.push({ X: segment.p2.X, Y: segment.p2.Y });
        todo.shift();
      } else {
        const divided = this.subdivide(segment.p1, segment.p2, segment.c1, segment.c2, 0.5);
        todo.splice(0, 1, divided[0], divided[1]);
      }
    }
    return finished;
  },
  subdivide: function(p1, p2, c1, c2, t) {
    const mid1 = {
      X: p1.X + (c1.X - p1.X) * t,
      Y: p1.Y + (c1.Y - p1.Y) * t
    };
    const mid2 = {
      X: c2.X + (p2.X - c2.X) * t,
      Y: c2.Y + (p2.Y - c2.Y) * t
    };
    const mid3 = {
      X: c1.X + (c2.X - c1.X) * t,
      Y: c1.Y + (c2.Y - c1.Y) * t
    };
    const mida = {
      X: mid1.X + (mid3.X - mid1.X) * t,
      Y: mid1.Y + (mid3.Y - mid1.Y) * t
    };
    const midb = {
      X: mid3.X + (mid2.X - mid3.X) * t,
      Y: mid3.Y + (mid2.Y - mid3.Y) * t
    };
    const midx = {
      X: mida.X + (midb.X - mida.X) * t,
      Y: mida.Y + (midb.Y - mida.Y) * t
    };
    const seg1 = { p1, p2: midx, c1: mid1, c2: mida };
    const seg2 = { p1: midx, p2, c1: midb, c2: mid2 };
    return [seg1, seg2];
  }
};
var Arc = {
  linearize: function(p1, p2, rx, ry, angle, largearc, sweep, tol) {
    const finished = [p2];
    let arc = this.svgToCenter(p1, p2, rx, ry, angle, largearc, sweep);
    const todo = [arc];
    while (todo.length > 0) {
      const currentArc = todo[0];
      const fullarc = this.centerToSvg(currentArc.center, currentArc.rx, currentArc.ry, currentArc.theta, currentArc.extent, currentArc.angle);
      const subarc = this.centerToSvg(currentArc.center, currentArc.rx, currentArc.ry, currentArc.theta, 0.5 * currentArc.extent, currentArc.angle);
      const arcmid = subarc.p2;
      const mid = {
        X: 0.5 * (fullarc.p1.X + fullarc.p2.X),
        Y: 0.5 * (fullarc.p1.Y + fullarc.p2.Y)
      };
      if (_withinDistance(mid, arcmid, tol)) {
        finished.unshift(fullarc.p2);
        todo.shift();
      } else {
        const arc1 = {
          center: currentArc.center,
          rx: currentArc.rx,
          ry: currentArc.ry,
          theta: currentArc.theta,
          extent: 0.5 * currentArc.extent,
          angle: currentArc.angle
        };
        const arc2 = {
          center: currentArc.center,
          rx: currentArc.rx,
          ry: currentArc.ry,
          theta: currentArc.theta + 0.5 * currentArc.extent,
          extent: 0.5 * currentArc.extent,
          angle: currentArc.angle
        };
        todo.splice(0, 1, arc1, arc2);
      }
    }
    return finished;
  },
  centerToSvg: function(center, rx, ry, theta1, extent, angleDegrees) {
    const theta2 = theta1 + extent;
    const radTheta1 = _degreesToRadians(theta1);
    const radTheta2 = _degreesToRadians(theta2);
    const angle = _degreesToRadians(angleDegrees);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const t1cos = Math.cos(radTheta1);
    const t1sin = Math.sin(radTheta1);
    const t2cos = Math.cos(radTheta2);
    const t2sin = Math.sin(radTheta2);
    const x0 = center.X + cos * rx * t1cos + -sin * ry * t1sin;
    const y0 = center.Y + sin * rx * t1cos + cos * ry * t1sin;
    const x1 = center.X + cos * rx * t2cos + -sin * ry * t2sin;
    const y1 = center.Y + sin * rx * t2cos + cos * ry * t2sin;
    const largearc = extent > 180 ? 1 : 0;
    const sweep = extent > 0 ? 1 : 0;
    return {
      p1: { X: x0, Y: y0 },
      p2: { X: x1, Y: y1 },
      rx,
      ry,
      angle,
      largearc,
      sweep
    };
  },
  svgToCenter: function(p1, p2, rx, ry, angleDegrees, largearc, sweep) {
    const mid = {
      X: 0.5 * (p1.X + p2.X),
      Y: 0.5 * (p1.Y + p2.Y)
    };
    const diff = {
      X: 0.5 * (p2.X - p1.X),
      Y: 0.5 * (p2.Y - p1.Y)
    };
    const angle = _degreesToRadians(angleDegrees % 360);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const x1 = cos * diff.X + sin * diff.Y;
    const y1 = -sin * diff.X + cos * diff.Y;
    rx = Math.abs(rx);
    ry = Math.abs(ry);
    let Prx = rx * rx;
    let Pry = ry * ry;
    const Px1 = x1 * x1;
    const Py1 = y1 * y1;
    const radiiCheck = Px1 / Prx + Py1 / Pry;
    if (radiiCheck > 1) {
      const radiiSqrt = Math.sqrt(radiiCheck);
      rx = radiiSqrt * rx;
      ry = radiiSqrt * ry;
      Prx = rx * rx;
      Pry = ry * ry;
    }
    let sign = largearc != sweep ? -1 : 1;
    let sq = (Prx * Pry - Prx * Py1 - Pry * Px1) / (Prx * Py1 + Pry * Px1);
    sq = sq < 0 ? 0 : sq;
    const coef = sign * Math.sqrt(sq);
    const cx1 = coef * (rx * y1 / ry);
    const cy1 = coef * -(ry * x1 / rx);
    const cx = mid.X + (cos * cx1 - sin * cy1);
    const cy = mid.Y + (sin * cx1 + cos * cy1);
    const ux = (x1 - cx1) / rx;
    const uy = (y1 - cy1) / ry;
    const vx = (-x1 - cx1) / rx;
    const vy = (-y1 - cy1) / ry;
    let n = Math.sqrt(ux * ux + uy * uy);
    let p = ux;
    sign = uy < 0 ? -1 : 1;
    let theta = sign * Math.acos(p / n);
    theta = _radiansToDegrees(theta);
    n = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy));
    p = ux * vx + uy * vy;
    sign = ux * vy - uy * vx < 0 ? -1 : 1;
    let delta = sign * Math.acos(p / n);
    delta = _radiansToDegrees(delta);
    if (sweep == 1 && delta > 0) {
      delta -= 360;
    } else if (sweep == 0 && delta < 0) {
      delta += 360;
    }
    delta %= 360;
    theta %= 360;
    return {
      center: { X: cx, Y: cy },
      rx,
      ry,
      theta,
      extent: delta,
      angle: angleDegrees
    };
  }
};
var GeometryUtil = {
  almostEqual: _almostEqual,
  QuadraticBezier,
  CubicBezier,
  Arc,
  getPolygonBounds: function(polygon) {
    if (!polygon || polygon.length < 3) {
      return null;
    }
    let xmin = polygon[0].X;
    let xmax = polygon[0].X;
    let ymin = polygon[0].Y;
    let ymax = polygon[0].Y;
    for (let i = 1; i < polygon.length; i++) {
      if (polygon[i].X > xmax) {
        xmax = polygon[i].X;
      } else if (polygon[i].X < xmin) {
        xmin = polygon[i].X;
      }
      if (polygon[i].Y > ymax) {
        ymax = polygon[i].Y;
      } else if (polygon[i].Y < ymin) {
        ymin = polygon[i].Y;
      }
    }
    return {
      x: xmin,
      y: ymin,
      width: xmax - xmin,
      height: ymax - ymin
    };
  },
  pointInPolygon: function(point, polygon) {
    if (!polygon || polygon.length < 3) {
      return null;
    }
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].X;
      const yi = polygon[i].Y;
      const xj = polygon[j].X;
      const yj = polygon[j].Y;
      if (_almostEqual(xi, point.X) && _almostEqual(yi, point.Y)) {
        return null;
      }
      if (_onSegment({ X: xi, Y: yi }, { X: xj, Y: yj }, point)) {
        return null;
      }
      if (_almostEqual(xi, xj) && _almostEqual(yi, yj)) {
        continue;
      }
      const intersect = yi > point.Y != yj > point.Y && point.X < (xj - xi) * (point.Y - yi) / (yj - yi) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  },
  polygonArea: function(polygon) {
    let area = 0;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      area += (polygon[j].X + polygon[i].X) * (polygon[j].Y - polygon[i].Y);
    }
    return 0.5 * area;
  }
};
var geometry_default = GeometryUtil;

// src/util/matrix.ts
var Matrix = class {
  queue = [];
  // list of matrixes to apply
  cache = null;
  // combined matrix cache
  constructor() {
    this.queue = [];
    this.cache = null;
  }
  // combine 2 matrixes
  // m1, m2 - [a, b, c, d, e, g]
  combine(m1, m2) {
    return [
      m1[0] * m2[0] + m1[2] * m2[1],
      m1[1] * m2[0] + m1[3] * m2[1],
      m1[0] * m2[2] + m1[2] * m2[3],
      m1[1] * m2[2] + m1[3] * m2[3],
      m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
      m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
    ];
  }
  isIdentity() {
    if (!this.cache) {
      this.cache = this.toArray();
    }
    const m = this.cache;
    if (m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0) {
      return true;
    }
    return false;
  }
  matrix(m) {
    if (m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0) {
      return this;
    }
    this.cache = null;
    this.queue.push(m);
    return this;
  }
  translate(tx, ty) {
    if (tx !== 0 || ty !== 0) {
      this.cache = null;
      this.queue.push([1, 0, 0, 1, tx, ty]);
    }
    return this;
  }
  scale(sx, sy) {
    if (sx !== 1 || sy !== 1) {
      this.cache = null;
      this.queue.push([sx, 0, 0, sy, 0, 0]);
    }
    return this;
  }
  rotate(angle, rx, ry) {
    let rad, cos, sin;
    if (angle !== 0) {
      this.translate(rx, ry);
      rad = angle * Math.PI / 180;
      cos = Math.cos(rad);
      sin = Math.sin(rad);
      this.queue.push([cos, sin, -sin, cos, 0, 0]);
      this.cache = null;
      this.translate(-rx, -ry);
    }
    return this;
  }
  skewX(angle) {
    if (angle !== 0) {
      this.cache = null;
      this.queue.push([1, 0, Math.tan(angle * Math.PI / 180), 1, 0, 0]);
    }
    return this;
  }
  skewY(angle) {
    if (angle !== 0) {
      this.cache = null;
      this.queue.push([1, Math.tan(angle * Math.PI / 180), 0, 1, 0, 0]);
    }
    return this;
  }
  // Flatten queue
  toArray() {
    if (this.cache) {
      return this.cache;
    }
    if (!this.queue.length) {
      this.cache = [1, 0, 0, 1, 0, 0];
      return this.cache;
    }
    this.cache = this.queue[0];
    if (this.queue.length === 1) {
      return this.cache;
    }
    for (let i = 1; i < this.queue.length; i++) {
      this.cache = this.combine(this.cache, this.queue[i]);
    }
    return this.cache;
  }
  // Apply list of matrixes to (x,y) point.
  // If `isRelative` set, `translate` component of matrix will be skipped
  calc(x, y, isRelative) {
    let m;
    if (!this.queue.length) {
      return [x, y];
    }
    if (!this.cache) {
      this.cache = this.toArray();
    }
    m = this.cache;
    return [
      x * m[0] + y * m[2] + (isRelative ? 0 : m[4]),
      x * m[1] + y * m[3] + (isRelative ? 0 : m[5])
    ];
  }
};
var matrix_default = Matrix;

// src/util/parser.ts
var import_svgpath = __toESM(require_svgpath2(), 1);
var SvgParser = class {
  svg = null;
  svgRoot = null;
  allowedElements = ["svg", "circle", "ellipse", "path", "polygon", "polyline", "rect", "line"];
  conf = {
    tolerance: 2,
    toleranceSvg: 5e-3
  };
  constructor() {
    this.svg = null;
    this.svgRoot = null;
  }
  config(config) {
    this.conf.tolerance = config.tolerance;
  }
  load(svgString) {
    if (!svgString || typeof svgString !== "string") {
      throw Error("invalid SVG string");
    }
    const parser = new DOMParser();
    const svg = parser.parseFromString(svgString, "image/svg+xml");
    this.svgRoot = null;
    if (svg) {
      this.svg = svg;
      for (let i = 0; i < svg.childNodes.length; i++) {
        const child = svg.childNodes[i];
        if (child.tagName && child.tagName === "svg") {
          this.svgRoot = child;
          break;
        }
      }
    } else {
      throw new Error("Failed to parse SVG string");
    }
    if (!this.svgRoot) {
      if (svg.documentElement && svg.documentElement.tagName === "svg") {
        this.svgRoot = svg.documentElement;
      } else {
        throw new Error("SVG has no children or invalid format");
      }
    }
    return this.svgRoot;
  }
  cleanInput() {
    if (!this.svgRoot) {
      throw new Error("No SVG root. Call load() first.");
    }
    this.applyTransform(this.svgRoot);
    this.flatten(this.svgRoot);
    this.filter(this.allowedElements);
    this.recurse(this.svgRoot, this.splitPath.bind(this));
    return this.svgRoot;
  }
  getStyle() {
    if (!this.svgRoot) {
      return false;
    }
    for (let i = 0; i < this.svgRoot.childNodes.length; i++) {
      const el = this.svgRoot.childNodes[i];
      if (el.tagName === "style") {
        return el;
      }
    }
    return false;
  }
  // takes an SVG transform string and returns corresponding Matrix
  transformParse(transformString) {
    const operations = {
      matrix: true,
      scale: true,
      rotate: true,
      translate: true,
      skewX: true,
      skewY: true
    };
    const CMD_SPLIT_RE = /\s*(matrix|translate|scale|rotate|skewX|skewY)\s*\(\s*(.+?)\s*\)[\s,]*/;
    const PARAMS_SPLIT_RE = /[\s,]+/;
    const matrix = new matrix_default();
    let cmd;
    let params;
    transformString.split(CMD_SPLIT_RE).forEach((item) => {
      if (!item.length) {
        return;
      }
      if (operations[item]) {
        cmd = item;
        return;
      }
      params = item.split(PARAMS_SPLIT_RE).map((i) => +i || 0);
      if (!cmd) return;
      switch (cmd) {
        case "matrix":
          if (params.length === 6) {
            matrix.matrix(params);
          }
          return;
        case "scale":
          if (params.length === 1) {
            matrix.scale(params[0], params[0]);
          } else if (params.length === 2) {
            matrix.scale(params[0], params[1]);
          }
          return;
        case "rotate":
          if (params.length === 1) {
            matrix.rotate(params[0], 0, 0);
          } else if (params.length === 3) {
            matrix.rotate(params[0], params[1], params[2]);
          }
          return;
        case "translate":
          if (params.length === 1) {
            matrix.translate(params[0], 0);
          } else if (params.length === 2) {
            matrix.translate(params[0], params[1]);
          }
          return;
        case "skewX":
          if (params.length === 1) {
            matrix.skewX(params[0]);
          }
          return;
        case "skewY":
          if (params.length === 1) {
            matrix.skewY(params[0]);
          }
          return;
      }
    });
    return matrix;
  }
  applyTransform(element, globalTransform) {
    globalTransform = globalTransform || "";
    let transformString = element.getAttribute("transform") || "";
    transformString = globalTransform + transformString;
    let transform;
    if (transformString && transformString.length > 0) {
      transform = this.transformParse(transformString);
    }
    if (!transform) {
      transform = new matrix_default();
    }
    const tarray = transform.toArray();
    const scale = Math.sqrt(tarray[0] * tarray[0] + tarray[2] * tarray[2]);
    if (element.tagName === "g" || element.tagName === "svg" || element.tagName === "defs" || element.tagName === "clipPath") {
      element.removeAttribute("transform");
      const children = Array.prototype.slice.call(element.childNodes);
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        if (child.tagName) {
          this.applyTransform(child, transformString);
        }
      }
    } else if (transform && !transform.isIdentity()) {
      const id = element.getAttribute("id");
      const className = element.getAttribute("class");
      switch (element.tagName) {
        case "ellipse": {
          if (!this.svg) break;
          const path = this.svg.createElementNS(element.namespaceURI, "path");
          const cx = parseFloat(element.getAttribute("cx") || "0");
          const cy = parseFloat(element.getAttribute("cy") || "0");
          const rx = parseFloat(element.getAttribute("rx") || "0");
          const ry = parseFloat(element.getAttribute("ry") || "0");
          const dEllipse = `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
          path.setAttribute("d", dEllipse);
          const transformPropertyEllipse = element.getAttribute("transform");
          if (transformPropertyEllipse) {
            path.setAttribute("transform", transformPropertyEllipse);
          }
          if (element.parentElement) {
            element.parentElement.replaceChild(path, element);
          }
          element = path;
        }
        case "path": {
          const dPath = element.getAttribute("d") || "";
          const p = (0, import_svgpath.default)(dPath).transform(tarray.join(" ")).abs().round(6).toString();
          element.setAttribute("d", p);
          element.removeAttribute("transform");
          break;
        }
        case "circle": {
          const transformed = transform.calc(parseFloat(element.getAttribute("cx") || "0"), parseFloat(element.getAttribute("cy") || "0"));
          element.setAttribute("cx", transformed[0].toString());
          element.setAttribute("cy", transformed[1].toString());
          element.setAttribute("r", (parseFloat(element.getAttribute("r") || "0") * scale).toString());
          element.removeAttribute("transform");
          break;
        }
        case "line": {
          const transformedStartPt = transform.calc(parseFloat(element.getAttribute("x1") || "0"), parseFloat(element.getAttribute("y1") || "0"));
          const transformedEndPt = transform.calc(parseFloat(element.getAttribute("x2") || "0"), parseFloat(element.getAttribute("y2") || "0"));
          element.setAttribute("x1", transformedStartPt[0].toString());
          element.setAttribute("y1", transformedStartPt[1].toString());
          element.setAttribute("x2", transformedEndPt[0].toString());
          element.setAttribute("y2", transformedEndPt[1].toString());
          element.removeAttribute("transform");
          break;
        }
        case "rect": {
          if (!this.svg) break;
          const polygon = this.svg.createElementNS(element.namespaceURI, "polygon");
          const x = parseFloat(element.getAttribute("x") || "0") || 0;
          const y = parseFloat(element.getAttribute("y") || "0") || 0;
          const w = parseFloat(element.getAttribute("width") || "0");
          const h = parseFloat(element.getAttribute("height") || "0");
          const p1 = { x, y };
          const p2 = { x: x + w, y };
          const p3 = { x: x + w, y: y + h };
          const p4 = { x, y: y + h };
          const pointsString = `${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y} ${p4.x},${p4.y}`;
          polygon.setAttribute("points", pointsString);
          const transformPropertyRect = element.getAttribute("transform");
          if (transformPropertyRect) {
            polygon.setAttribute("transform", transformPropertyRect);
          }
          if (element.parentElement) {
            element.parentElement.replaceChild(polygon, element);
          }
          element = polygon;
        }
        case "polygon":
        case "polyline": {
          const pointsVal = element.getAttribute("points") || "";
          const pointsList = pointsVal.trim().split(/[\s,]+/);
          const transformedPoints = [];
          for (let i = 0; i < pointsList.length; i += 2) {
            const px = parseFloat(pointsList[i]);
            const py = parseFloat(pointsList[i + 1]);
            if (isNaN(px) || isNaN(py)) continue;
            const pt = transform.calc(px, py);
            transformedPoints.push(pt[0] + "," + pt[1]);
          }
          element.setAttribute("points", transformedPoints.join(" "));
          element.removeAttribute("transform");
          break;
        }
      }
      if (id) {
        element.setAttribute("id", id);
      }
      if (className) {
        element.setAttribute("class", className);
      }
    }
  }
  flatten(element) {
    for (let i = 0; i < element.childNodes.length; i++) {
      this.flatten(element.childNodes[i]);
    }
    if (element.tagName !== "svg") {
      if (element.parentElement) {
        while (element.childNodes.length > 0) {
          element.parentElement.appendChild(element.childNodes[0]);
        }
      }
    }
  }
  filter(whitelist, element) {
    if (!whitelist || whitelist.length === 0) {
      throw Error("invalid whitelist");
    }
    element = element || this.svgRoot;
    for (let i = 0; i < element.childNodes.length; i++) {
      this.filter(whitelist, element.childNodes[i]);
    }
    if (element.childNodes.length === 0 && whitelist.indexOf(element.tagName) < 0) {
      if (element.parentElement) {
        element.parentElement.removeChild(element);
      }
    }
  }
  splitPath(path) {
    if (!path || path.tagName !== "path" || !path.parentElement) {
      return false;
    }
    const d = path.getAttribute("d");
    if (!d) return false;
    const pathObj = (0, import_svgpath.default)(d).abs().unshort();
    const segs = [];
    pathObj.iterate((s) => {
      segs.push({ cmd: s[0], params: s.slice(1) });
    });
    const subPaths = [];
    let currentSubPath = [];
    segs.forEach((s) => {
      if (s.cmd === "M") {
        if (currentSubPath.length > 0) {
          subPaths.push(currentSubPath);
          currentSubPath = [];
        }
      }
      currentSubPath.push(s);
    });
    if (currentSubPath.length > 0) {
      subPaths.push(currentSubPath);
    }
    if (subPaths.length <= 1) {
      return false;
    }
    const addedPaths = [];
    subPaths.forEach((sub) => {
      let newD = "";
      sub.forEach((s) => {
        newD += s.cmd + " " + s.params.join(" ") + " ";
      });
      const p = path.cloneNode();
      p.setAttribute("d", newD);
      path.parentElement.insertBefore(p, path);
      addedPaths.push(p);
    });
    path.remove();
    return addedPaths;
  }
  recurse(element, func) {
    const children = Array.prototype.slice.call(element.childNodes);
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (child.tagName) {
        this.recurse(child, func);
      }
    }
    func(element);
  }
  polygonify(element) {
    const poly = [];
    switch (element.tagName) {
      case "polygon":
      case "polyline": {
        const pointsVal = element.getAttribute("points") || "";
        const pointsList = pointsVal.trim().split(/[\s,]+/);
        for (let i = 0; i < pointsList.length; i += 2) {
          const px = parseFloat(pointsList[i]);
          const py = parseFloat(pointsList[i + 1]);
          if (!isNaN(px) && !isNaN(py)) {
            poly.push({ X: px, Y: py });
          }
        }
        break;
      }
      case "rect": {
        const x = parseFloat(element.getAttribute("x") || "0") || 0;
        const y = parseFloat(element.getAttribute("y") || "0") || 0;
        const w = parseFloat(element.getAttribute("width") || "0");
        const h = parseFloat(element.getAttribute("height") || "0");
        poly.push({ X: x, Y: y });
        poly.push({ X: x + w, Y: y });
        poly.push({ X: x + w, Y: y + h });
        poly.push({ X: x, Y: y + h });
        break;
      }
      case "circle": {
        const radius = parseFloat(element.getAttribute("r") || "0");
        const cx = parseFloat(element.getAttribute("cx") || "0");
        const cy = parseFloat(element.getAttribute("cy") || "0");
        const circleTol = Math.min(this.conf.tolerance, 0.05 * radius);
        let num = Math.ceil(2 * Math.PI / Math.acos(1 - circleTol / radius));
        if (num < 3 || isNaN(num)) {
          num = 3;
        }
        for (let i = 0; i < num; i++) {
          const theta = i * (2 * Math.PI / num);
          poly.push({
            X: radius * Math.cos(theta) + cx,
            Y: radius * Math.sin(theta) + cy
          });
        }
        break;
      }
      case "ellipse": {
        const rx = parseFloat(element.getAttribute("rx") || "0");
        const ry = parseFloat(element.getAttribute("ry") || "0");
        const maxradius = Math.max(rx, ry);
        const cxEllipse = parseFloat(element.getAttribute("cx") || "0");
        const cyEllipse = parseFloat(element.getAttribute("cy") || "0");
        const ellipseTol = Math.min(this.conf.tolerance, 0.05 * maxradius);
        let numEllipse = Math.ceil(2 * Math.PI / Math.acos(1 - ellipseTol / maxradius));
        if (numEllipse < 3 || isNaN(numEllipse)) {
          numEllipse = 3;
        }
        for (let i = 0; i < numEllipse; i++) {
          const theta = i * (2 * Math.PI / numEllipse);
          poly.push({
            X: rx * Math.cos(theta) + cxEllipse,
            Y: ry * Math.sin(theta) + cyEllipse
          });
        }
        break;
      }
      case "path": {
        const d = element.getAttribute("d") || "";
        const pathObj = (0, import_svgpath.default)(d).abs().unshort();
        let x = 0, y = 0;
        pathObj.iterate((s, _index, curX, curY) => {
          const command = s[0];
          const params = s.slice(1);
          x = curX;
          y = curY;
          switch (command) {
            case "M":
            case "L":
              poly.push({ X: params[0], Y: params[1] });
              break;
            case "H":
              poly.push({ X: params[0], Y: y });
              break;
            case "V":
              poly.push({ X: x, Y: params[0] });
              break;
            case "C": {
              const p1 = { X: x, Y: y };
              const c1 = { X: params[0], Y: params[1] };
              const c2 = { X: params[2], Y: params[3] };
              const p2 = { X: params[4], Y: params[5] };
              const pts = geometry_default.CubicBezier.linearize(p1, p2, c1, c2, this.conf.tolerance);
              pts.shift();
              pts.forEach((p) => poly.push(p));
              break;
            }
            case "Q": {
              const p1Q = { X: x, Y: y };
              const c1Q = { X: params[0], Y: params[1] };
              const p2Q = { X: params[2], Y: params[3] };
              const ptsQ = geometry_default.QuadraticBezier.linearize(p1Q, p2Q, c1Q, this.conf.tolerance);
              ptsQ.shift();
              ptsQ.forEach((p) => poly.push(p));
              break;
            }
            case "A": {
              const p1A = { X: x, Y: y };
              const p2A = { X: params[5], Y: params[6] };
              const rx = params[0];
              const ry = params[1];
              const angle = params[2];
              const largeArc = params[3];
              const sweep = params[4];
              const ptsA = geometry_default.Arc.linearize(p1A, p2A, rx, ry, angle, largeArc, sweep, this.conf.tolerance);
              ptsA.shift();
              ptsA.forEach((p) => poly.push(p));
              break;
            }
          }
        });
        break;
      }
    }
    while (poly.length > 0 && geometry_default.almostEqual(poly[0].X, poly[poly.length - 1].X, this.conf.toleranceSvg) && geometry_default.almostEqual(poly[0].Y, poly[poly.length - 1].Y, this.conf.toleranceSvg)) {
      poly.pop();
    }
    return poly;
  }
};
var parser_default = new SvgParser();

// wasm-geometry/pkg/svgnest_wasm.js
var WasmEngine = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    WasmEngineFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_wasmengine_free(ptr, 0);
  }
  clear_nfp_cache() {
    wasm.wasmengine_clear_nfp_cache(this.__wbg_ptr);
  }
  /**
   * `tasks`: flat `[inside (0/1), cA, cB, rot_idx, ...]`.
   * Returns binary-packed entries computed in this call for syncing sibling workers.
   * @param {Int32Array} tasks
   * @returns {Int32Array}
   */
  compute_nfp_batch(tasks) {
    const ptr0 = passArray32ToWasm0(tasks, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.wasmengine_compute_nfp_batch(this.__wbg_ptr, ptr0, len0);
    var v2 = getArrayI32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v2;
  }
  /**
   * @param {Int32Array} packed
   */
  import_nfps(packed) {
    const ptr0 = passArray32ToWasm0(packed, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    wasm.wasmengine_import_nfps(this.__wbg_ptr, ptr0, len0);
  }
  /**
   * Initializes problem geometry using canonical shape IDs computed on the host.
   * `canon_meta`: [canon_count, (outer_len, hole_count, hole0_len, ...)*]
   * `part_meta`: [part_count, (shape_id)*]
   * `origins_flat`: [ox0, oy0, ox1, oy1, ...]
   * @param {Float64Array} bin_coords
   * @param {Int32Array} canon_meta
   * @param {Float64Array} canon_coords
   * @param {Int32Array} part_shape_ids
   * @param {Float64Array} origins_flat
   * @param {number} num_rot
   * @param {boolean} use_holes
   * @param {boolean} explore_concave
   */
  init_problem(bin_coords, canon_meta, canon_coords, part_shape_ids, origins_flat, num_rot, use_holes, explore_concave) {
    const ptr0 = passArrayF64ToWasm0(bin_coords, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArray32ToWasm0(canon_meta, wasm.__wbindgen_malloc);
    const len1 = WASM_VECTOR_LEN;
    const ptr2 = passArrayF64ToWasm0(canon_coords, wasm.__wbindgen_malloc);
    const len2 = WASM_VECTOR_LEN;
    const ptr3 = passArray32ToWasm0(part_shape_ids, wasm.__wbindgen_malloc);
    const len3 = WASM_VECTOR_LEN;
    const ptr4 = passArrayF64ToWasm0(origins_flat, wasm.__wbindgen_malloc);
    const len4 = WASM_VECTOR_LEN;
    wasm.wasmengine_init_problem(this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, num_rot, use_holes, explore_concave);
  }
  constructor() {
    const ret = wasm.wasmengine_new();
    this.__wbg_ptr = ret >>> 0;
    WasmEngineFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @param {Int32Array} order
   * @param {Int32Array} rot_indices
   * @returns {Float64Array}
   */
  place_individual(order, rot_indices) {
    const ptr0 = passArray32ToWasm0(order, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArray32ToWasm0(rot_indices, wasm.__wbindgen_malloc);
    const len1 = WASM_VECTOR_LEN;
    const ret = wasm.wasmengine_place_individual(this.__wbg_ptr, ptr0, len0, ptr1, len1);
    var v3 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
    return v3;
  }
};
if (Symbol.dispose) WasmEngine.prototype[Symbol.dispose] = WasmEngine.prototype.free;
var WasmGa = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    WasmGaFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_wasmga_free(ptr, 0);
  }
  /**
   * @param {number} bin_w
   * @param {number} bin_h
   * @param {Float64Array} part_rot_wh
   * @param {Int32Array} adam_order
   * @param {number} pop_size
   * @param {number} mutation_rate
   * @param {number} num_rot
   * @param {number} seed_lo
   * @param {number} seed_hi
   */
  constructor(bin_w, bin_h, part_rot_wh, adam_order, pop_size, mutation_rate, num_rot, seed_lo, seed_hi) {
    const ptr0 = passArrayF64ToWasm0(part_rot_wh, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArray32ToWasm0(adam_order, wasm.__wbindgen_malloc);
    const len1 = WASM_VECTOR_LEN;
    const ret = wasm.wasmga_new(bin_w, bin_h, ptr0, len0, ptr1, len1, pop_size, mutation_rate, num_rot, seed_lo, seed_hi);
    this.__wbg_ptr = ret >>> 0;
    WasmGaFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * Returns flat `[batch_count, n_parts, (pop_idx, order[0..n], rot_idx[0..n])*]`.
   * @param {boolean} first_only
   * @returns {Int32Array}
   */
  next_batch(first_only) {
    const ret = wasm.wasmga_next_batch(this.__wbg_ptr, first_only);
    var v1 = getArrayI32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @param {number} pop_idx
   * @param {number} fitness
   */
  set_fitness(pop_idx, fitness) {
    wasm.wasmga_set_fitness(this.__wbg_ptr, pop_idx, fitness);
  }
};
if (Symbol.dispose) WasmGa.prototype[Symbol.dispose] = WasmGa.prototype.free;
function clean_polygon_wasm(coords, tolerance, outward) {
  const ptr0 = passArrayF64ToWasm0(coords, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.clean_polygon_wasm(ptr0, len0, tolerance, outward);
  var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v2;
}
function init_panic_hook() {
  wasm.init_panic_hook();
}
function offset_polygon_wasm(coords, delta, curve_tolerance) {
  const ptr0 = passArrayF64ToWasm0(coords, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.offset_polygon_wasm(ptr0, len0, delta, curve_tolerance);
  var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v2;
}
function __wbg_get_imports() {
  const import0 = {
    __proto__: null,
    __wbg___wbindgen_throw_be289d5034ed271b: function(arg0, arg1) {
      throw new Error(getStringFromWasm0(arg0, arg1));
    },
    __wbg_error_7534b8e9a36f1ab4: function(arg0, arg1) {
      let deferred0_0;
      let deferred0_1;
      try {
        deferred0_0 = arg0;
        deferred0_1 = arg1;
        console.error(getStringFromWasm0(arg0, arg1));
      } finally {
        wasm.__wbindgen_free(deferred0_0, deferred0_1, 1);
      }
    },
    __wbg_new_8a6f238a6ece86ea: function() {
      const ret = new Error();
      return ret;
    },
    __wbg_stack_0ed75d68575b0f3c: function(arg0, arg1) {
      const ret = arg1.stack;
      const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
      const len1 = WASM_VECTOR_LEN;
      getDataViewMemory0().setInt32(arg0 + 4 * 1, len1, true);
      getDataViewMemory0().setInt32(arg0 + 4 * 0, ptr1, true);
    },
    __wbindgen_init_externref_table: function() {
      const table = wasm.__wbindgen_externrefs;
      const offset = table.grow(4);
      table.set(0, void 0);
      table.set(offset + 0, void 0);
      table.set(offset + 1, null);
      table.set(offset + 2, true);
      table.set(offset + 3, false);
    }
  };
  return {
    __proto__: null,
    "./svgnest_wasm_bg.js": import0
  };
}
var WasmEngineFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_wasmengine_free(ptr >>> 0, 1));
var WasmGaFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_wasmga_free(ptr >>> 0, 1));
function getArrayF64FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getFloat64ArrayMemory0().subarray(ptr / 8, ptr / 8 + len);
}
function getArrayI32FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getInt32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}
var cachedDataViewMemory0 = null;
function getDataViewMemory0() {
  if (cachedDataViewMemory0 === null || cachedDataViewMemory0.buffer.detached === true || cachedDataViewMemory0.buffer.detached === void 0 && cachedDataViewMemory0.buffer !== wasm.memory.buffer) {
    cachedDataViewMemory0 = new DataView(wasm.memory.buffer);
  }
  return cachedDataViewMemory0;
}
var cachedFloat64ArrayMemory0 = null;
function getFloat64ArrayMemory0() {
  if (cachedFloat64ArrayMemory0 === null || cachedFloat64ArrayMemory0.byteLength === 0) {
    cachedFloat64ArrayMemory0 = new Float64Array(wasm.memory.buffer);
  }
  return cachedFloat64ArrayMemory0;
}
var cachedInt32ArrayMemory0 = null;
function getInt32ArrayMemory0() {
  if (cachedInt32ArrayMemory0 === null || cachedInt32ArrayMemory0.byteLength === 0) {
    cachedInt32ArrayMemory0 = new Int32Array(wasm.memory.buffer);
  }
  return cachedInt32ArrayMemory0;
}
function getStringFromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return decodeText(ptr, len);
}
var cachedUint32ArrayMemory0 = null;
function getUint32ArrayMemory0() {
  if (cachedUint32ArrayMemory0 === null || cachedUint32ArrayMemory0.byteLength === 0) {
    cachedUint32ArrayMemory0 = new Uint32Array(wasm.memory.buffer);
  }
  return cachedUint32ArrayMemory0;
}
var cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
  if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
    cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
  }
  return cachedUint8ArrayMemory0;
}
function passArray32ToWasm0(arg, malloc) {
  const ptr = malloc(arg.length * 4, 4) >>> 0;
  getUint32ArrayMemory0().set(arg, ptr / 4);
  WASM_VECTOR_LEN = arg.length;
  return ptr;
}
function passArrayF64ToWasm0(arg, malloc) {
  const ptr = malloc(arg.length * 8, 8) >>> 0;
  getFloat64ArrayMemory0().set(arg, ptr / 8);
  WASM_VECTOR_LEN = arg.length;
  return ptr;
}
function passStringToWasm0(arg, malloc, realloc) {
  if (realloc === void 0) {
    const buf = cachedTextEncoder.encode(arg);
    const ptr2 = malloc(buf.length, 1) >>> 0;
    getUint8ArrayMemory0().subarray(ptr2, ptr2 + buf.length).set(buf);
    WASM_VECTOR_LEN = buf.length;
    return ptr2;
  }
  let len = arg.length;
  let ptr = malloc(len, 1) >>> 0;
  const mem = getUint8ArrayMemory0();
  let offset = 0;
  for (; offset < len; offset++) {
    const code = arg.charCodeAt(offset);
    if (code > 127) break;
    mem[ptr + offset] = code;
  }
  if (offset !== len) {
    if (offset !== 0) {
      arg = arg.slice(offset);
    }
    ptr = realloc(ptr, len, len = offset + arg.length * 3, 1) >>> 0;
    const view = getUint8ArrayMemory0().subarray(ptr + offset, ptr + len);
    const ret = cachedTextEncoder.encodeInto(arg, view);
    offset += ret.written;
    ptr = realloc(ptr, len, offset, 1) >>> 0;
  }
  WASM_VECTOR_LEN = offset;
  return ptr;
}
var cachedTextDecoder = new TextDecoder("utf-8", { ignoreBOM: true, fatal: true });
cachedTextDecoder.decode();
var MAX_SAFARI_DECODE_BYTES = 2146435072;
var numBytesDecoded = 0;
function decodeText(ptr, len) {
  numBytesDecoded += len;
  if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
    cachedTextDecoder = new TextDecoder("utf-8", { ignoreBOM: true, fatal: true });
    cachedTextDecoder.decode();
    numBytesDecoded = len;
  }
  return cachedTextDecoder.decode(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}
var cachedTextEncoder = new TextEncoder();
if (!("encodeInto" in cachedTextEncoder)) {
  cachedTextEncoder.encodeInto = function(arg, view) {
    const buf = cachedTextEncoder.encode(arg);
    view.set(buf);
    return {
      read: arg.length,
      written: buf.length
    };
  };
}
var WASM_VECTOR_LEN = 0;
var wasmModule;
var wasm;
function __wbg_finalize_init(instance, module) {
  wasm = instance.exports;
  wasmModule = module;
  cachedDataViewMemory0 = null;
  cachedFloat64ArrayMemory0 = null;
  cachedInt32ArrayMemory0 = null;
  cachedUint32ArrayMemory0 = null;
  cachedUint8ArrayMemory0 = null;
  wasm.__wbindgen_start();
  return wasm;
}
async function __wbg_load(module, imports) {
  if (typeof Response === "function" && module instanceof Response) {
    if (typeof WebAssembly.instantiateStreaming === "function") {
      try {
        return await WebAssembly.instantiateStreaming(module, imports);
      } catch (e) {
        const validResponse = module.ok && expectedResponseType(module.type);
        if (validResponse && module.headers.get("Content-Type") !== "application/wasm") {
          console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);
        } else {
          throw e;
        }
      }
    }
    const bytes = await module.arrayBuffer();
    return await WebAssembly.instantiate(bytes, imports);
  } else {
    const instance = await WebAssembly.instantiate(module, imports);
    if (instance instanceof WebAssembly.Instance) {
      return { instance, module };
    } else {
      return instance;
    }
  }
  function expectedResponseType(type) {
    switch (type) {
      case "basic":
      case "cors":
      case "default":
        return true;
    }
    return false;
  }
}
async function __wbg_init(module_or_path) {
  if (wasm !== void 0) return wasm;
  if (module_or_path !== void 0) {
    if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
      ({ module_or_path } = module_or_path);
    } else {
      console.warn("using deprecated parameters for the initialization function; pass a single object instead");
    }
  }
  if (module_or_path === void 0) {
    module_or_path = new URL("svgnest_wasm_bg.wasm", import.meta.url);
  }
  const imports = __wbg_get_imports();
  if (typeof module_or_path === "string" || typeof Request === "function" && module_or_path instanceof Request || typeof URL === "function" && module_or_path instanceof URL) {
    module_or_path = fetch(module_or_path);
  }
  const { instance, module } = await __wbg_load(await module_or_path, imports);
  return __wbg_finalize_init(instance, module);
}

// wasm-geometry/pkg/svgnest_wasm_bg.wasm
var svgnest_wasm_bg_default = __toBinary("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GjYCQCACIA4gDyAtQiCIp0giDxsiFigCBCEaIA4gAiAPGykCACEtIAIgFigCADYCOCACIC03AgAgFSAaNgIAIBAgCSAFIC9CIIinICxCIIinSCIPGygCBCITNgIAIAIgAkEQQSAgDxtqKAIANgIgIAIgLyAsIA8bIi83AhAgAkHAAEEYIBggG0oiDxtqKQIAISwgEiAGIBwgDxsoAgQiHzYCACACQRhBwAAgDxtqKAIAIQ8gAiAsNwIYIAIgDzYCQCACQShBMCALIAJBNGoiFigCAEoiCxtqKAIAIRggByACQTBqIg8gCxsoAgQhGyACIAJBMEEoIAsbaikCACIwNwIoIBYgGzYCACACIBg2AjAgICACIAkgL0IgiKcgLUIgiKdIIgsbIhgoAgQiHjYCACACIBgoAgA2AhAgAiAvIC0gCxsiLTcCACAZIAggBiAsQiCIpyAuQiCIp0giCxsoAgQiITYCACACIAJBCEEYIAsbaigCADYCGCACICwgLiALGyIuNwIIIAUgByATIDBCIIinSiILGygCBCEYIAIgAkEgQSggCxtqKAIANgIoIBEgGDYCACACIDAgAikCICALGyIvNwIgIAJBwABBOCAaIB9KIgsbaikCACEsIAJBOEHAACALG2ooAgAhGiASIA4gHCALGygCBCITNgIAIAIgGjYCQCACICw3AjggECAIIAUgL0IgiKcgLkIgiKdIIgsbKAIEIho2AgAgAiACQQhBICALG2ooAgA2AiAgAiAvIC4gCxsiLjcCCCAGIA8gGyAhSCILGygCBCEbIAJBGEEwIAsbaigCACEfIAIgAkEwQRggCxtqKQIAIi83AhggAiAfNgIwIBYgGzYCACAVIAcgDiAYICxCIIinSiILGygCBCIYNgIAIAIgAkEoQTggCxtqKAIANgI4IAIgLCACKQIoIAsbIjA3AiggDCACIAggLkIgiKcgLUIgiKdIIgsbIgwoAgQiHzYCACACIAwoAgA2AgggAiAuIC0gCxs3AgAgBSAJIBogHkgiCxspAgAhLCAQIAkgBSALGygCBCIaNgIAIAIgAkEQQSAgCxtqKAIANgIgIAIgLDcCECARIAYgByAwQiCIpyAvQiCIp0giCxsoAgQiDDYCACACIAJBGEEoIAsbaigCADYCKCACIDAgLyALGyItNwIYIA8gHCATIBtIIhwbKAIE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IAIMAQtBASEJIAgLIgopAgA3AgAgAEEIaiAKQQhqKAIANgIAIABBDGohACAJQQxsIAhqIQggCUEBc0EMbCACaiECIA0CfwJAAkAgDCgCACIEIAcoAgAiBUcEQCAEIAVODQEMAgsgDEEEaigCACAHQQRqKAIASA0BC0EAIQkgDAwBC0EBIQkgBwsiCikCADcCACANQQhqIApBCGooAgA2AgAgDUEMayENIAcgCUF0bGohByAJQQxsIAxqQQxrIQwgEEEBayIQDQALIAdBDGohASALQQFxBH8gACACIAggASACSyIDGyIEKQIANwIAIABBCGogBEEIaigCADYCACAIIAEgAk1BDGxqIQggAiADQQxsagUgAgsgAUYgCCAMQQxqRnENABDFAQALIBFBMGokAAv0HAIQfwh+IwBBMGsiEyQAAkACQAJAAkAgAUEhSQRAIAEhCwwBCyACQQxrIRUDQCAERQRAIAAgASACIANBASAGEC0MBQsgACABQQN2IgxB1ABsaiEHIAAgDEEwbGohCAJAIAFBwABPBEAgACAIIAcgDCAGEIkBIQggBigCACEKDAELIAYoAgAiCigCACIMNAIEIhcgCEEEajQCACIZfSAINAIAIhogADQCACIbfX4gGiAMNAIAIhx9IBkgAEEEajQCACIdfX58QgBVIgwgFyAHQQRqNAIAIhd9Ih4gBzQCACIYIBt9fiAYIBx9IhsgFyAdfX58QgBVcwRAIAAhCAwBCyAHIAggDCAeIBggGn1+IBcgGX0gG358QgBVcxshCAsgBEEBayEEIBNBEGogCEEIaigCADYCACATIAgpAgA3AwggCCAAa0EMbiEMAkACQAJAIAUEQCAKKAIAIgc0AgQgCEEEajQCACIZfSAINAIAIhogBTQCAH1+IBogBzQCAH0gGSAFQQRqNAIAfX58QgBXDQELIAEgA0sNBUEAIQsgACEHIAIgAUEMbCISaiIRIQkgDCENA0AgACANQQNrIg5BACANIA5PG0EMbGoiDyAHSwRAIAooAgAiDjQCBCEZIA40AgAhGgNAIAtBDGwgAiAJQQxrIBkgCEEEaiIONAIAIhd9IAg0AgAiGCAHNAIAfX4gGCAafSAXIAdBBGo0AgB9fnxCAFUiEBtqIhQgBykCADcCACAUQQhqIAdBCGooAgA2AgAgCyAQaiILQQxsIAIgCUEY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DQALCyALQQJJDQIgAyALQRBqSQ0AQQEhCiACIAtBAXYiD0EobCIBaiEDIAAgAWohBgJAIAtBB0sEQCAAIAIQTCAGIAMQTEEEIQoMAQsgAiAAKQMANwMAIAJBIGogAEEgaikDADcDACACQRhqIABBGGopAwA3AwAgAkEQaiAAQRBqKQMANwMAIAJBCGogAEEIaikDADcDACADQSBqIAZBIGopAwA3AwAgA0EYaiAGQRhqKQMANwMAIANBEGogBkEQaikDADcDACADQQhqIAZBCGopAwA3AwAgAyAGKQMANwMACyALIA9rIREgCiAPTw0BIApBKGwhDSAKQQFqIQcgCiEIA0AgByEBIAIgCEEobCIFaiIEIAAgBWoiBSkDACIWNwMAIARBIGogBUEgaiIHKQMANwMAIARBGGogBUEYaiIIKQMANwMAIARBEGogBUEQaikDADcDACAEQQhqIAVBCGopAwAiGDcDACAYQgAgFqdBAXEbIhdCP4dCAYggF4UiFyAEQSBrKQMAQgAgBEEoaygCABsiGUI/h0IBiCAZhVMEQCAOQRBqIgwgBykDADcDACAOQQhqIhAgCCkDADcDACAOIAUpAxA3AwAgDSEJAn8DQCACIAlqIgQgBEEoayIFKQMANwMAIARBIGogBUEgaikDADcDACAEQRhqIAVBGGopAwA3AwAgBEEQaiAFQRBqKQMANwMAIARBCGogBUEIaikDADcDACACIAlBKEYNARogCUEoayEJIBcgBEHIAGspAwBCACAEQdAAaygCABsiGUI/h0IBiCAZhVMNAAsgAiAJagsiByAYNwMIIAcgFjcDACAHIA4pAwA3AxAgB0EYaiAQKQMANwMAIAdBIGogDCkDADcDAAsgDUEoaiENIAEgASAPSSIEaiEHIAEhCCAEDQALDAELAAsgCiARSQRAIApBKGwhCCAKQQFqIQdBKCEBIAMhBANAIAchBSADIApBKGwiCmoiByAGIApqIgopAwAiFjcDACAHQSBqIApBIGoiCSkDADcDACAHQRhqIApBGGoiDSkDADcDACAHQRBqIApBEGopAwA3AwAgB0EIaiAKQQhqKQMAIhg3AwAgGEIAIBanQQFxGyIXQj+HQgGIIBeFIhcgB0EgaykDAEIAIAdBKGsoAgAbIhlCP4dCAYggGYVTBEAgDkEQaiIQIAkpAwA3AwAgDkEIaiISIA0pAwA3AwAgDiAKKQMQNwMAIAEhDCAEIQkCfwNAIAggCWoiByAHQShrIgopAwA3AwAgB0EgaiAKQSBqKQMANwMAIAdBGGogCkEYaikDADcDACAHQRBqIApBEGopAwA3AwAgB0EIaiAKQQhqKQMANwMAIAMgCCAMRg0BGiAMQShqIQwgCUEoayEJIBcgB0HIAGspAwBCACAHQdAAaygCABsiGUI/h0IBiCAZhVMNAAsgCCAJagsiByAYNwMIIAcgFjcDACAHIA4pAwA3AxAgB0EYaiASKQMANwMAIAdBIGogECkDADcDAAsgAUEoayEBIARBKGohBCAFIAUgEUkiCWohByAFIQogCQ0ACwsgA0EoayEIIAIgC0EobEEoayIBaiEJIAAgAWohBwNAIAAgAyACIANBCGopAwBCACADKAIAGyIWQj+HQgGIIBaFIhYgAkEIaikDAEIAIAIoAgAbIhhCP4dCAYggGIUiGFMiBBsiASkDADcDACAAQSBqIAFBIGopAwA3AwAgAEEYaiABQRhqKQMANwMAIABBEGogAUEQaikDADcDACAAQQhqIAFBCGopAwA3AwAgByAIIAkgCUEIaikDAEIAIAkoAgAbIhdCP4dCAYggF4UiFyAIQQhqKQMAQgAgCCgCABsiGUI/h0IBiCAZhSIZUyIFGyIBKQMANwMAIAdBIGogAUEgaikDADcDACAHQRhqIAFBGGopAwA3AwAgB0EQaiABQRBqKQMANwMAIAdBCGogAUEIaikDADcDACACIBYgGFlBKGxqIQIgAyAEQShsaiEDIAhBWEEAIAUbaiEIIAlBWEEAIBcgGVkbaiEJIAdBKGshByAAQShqIQAgD0EBayIPDQALIAhBKGohBCALQQFxBH8gACACIAMgAiAESSIFGyIBKQMANwMAIABBIGogAUEgaikDADcDACAAQRhqIAFBGGopAwA3AwAgAEEQaiABQRBqKQMANwMAIABBCGogAUEIaikDADcDACADIAIgBE9BKGxqIQMgAiAFQShsagUgAgsgBEYgAyAJQShqRnENABDFAQALIA5BQGskAAvpJgIbfwJ+IwBBIGsiESQAIAEoAgQhCiACKAIIIQ8gAigCBCEWAkACQAJAAkACQAJAAkAgASgCCCIMQRFPBEAgCigCCCEFAkAgDCILQQxsIhJBDGsiFUEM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DQALCyAMQQJJDQIgAyAMQRBqSQ0AQQEhCiAMQQF2IQECQCAMQQdLBEBBBCEKIAAgAEEYaigCACIEIABBBGooAgAiBkhBFGxqIgUgAEE8QSggAEFAaygCACAAQSxqKAIASCIHG2oiAyAAIAQgBk5BFGxqIgQgAEEoQTwgBxtqIgZBBGooAgAgBEEEaigCAEgiBxsgA0EEaigCACAFQQRqKAIASCIIGyILQQRqKAIAIQ4gBiAEIAMgCBsgBxsiCUEEaigCACENIAJBEGogAyAFIAgbIgNBEGooAgA2AgAgAkEIaiADQQhqKQIANwIAIAIgAykCADcCACACIAkgCyANIA5IIgUbIgMpAgA3AhQgAkEkaiADQRBqKAIANgIAIAJBHGogA0EIaikCADcCACACQThqIAsgCSAFGyIDQRBqKAIANgIAIAJBMGogA0EIaikCADcCACACIAMpAgA3AiggAiAEIAYgBxsiAykCADcCPCACQcQAaiADQQhqKQIANwIAIAJBzABqIANBEGooAgA2AgAgACABQRRsIg1qIgNBKEE8IANBQGsoAgAgA0EsaigCAEgiBRtqIgYgAyADQRhqKAIAIgcgA0EEaigCACIITkEUbGoiBCADQTxBKCAFG2oiBSAFQQRqKAIAIAMgByAISEEUbGoiB0EEaigCAEgiCBsgBkEEaigCACAEQQRqKAIASCILGyIJQQRqKAIAIRIgByAFIAQgCxsgCBsiDkEEaigCACEQIAIgDWoiA0EQaiAFIAcgCBsiBUEQaigCADYCACADQQhqIAVBCGopAgA3AgAgAyAFKQIANwIAIAMgCSAOIBAgEkoiBxsiBSkCADcCFCADQSRqIAVBEGooAgA2AgAgA0EcaiAFQQhqKQIANwIAIAMgDiAJIAcbIgUpAgA3AiggA0EwaiAFQQhqKQIANwIAIANBOGogBUEQaigCADYCACADIAQgBiALGyIEKQIANwI8IANBxABqIARBCGopAgA3AgAgA0HMAGogBEEQaigCADYCAAwBCyACIAApAgA3AgAgAkEQaiAAQRBqKAIANgIAIAJBCGogAEEIaikCADcCACACIAFBFGwiBGoiA0EQaiAAIARqIgRBEGooAgA2AgAgA0EIaiAEQQhqKQIANwIAIAMgBCkCADcCAAsgDCABayEOIAEgCk0NASAKQRRsIQMgCkEBaiEHIAohCANAIAIgCEEUbCIFaiIEIAAgBWoiBSkCADcCACAEQRBqIAVBEGooAgA2AgAgBEEIaiAFQQhqIgUpAgA3AgAgBEEEaigCACIGIARBEGsoAgBIBEAgBCgCACEJIAMhCAJ/A0AgAiAIaiIEIARBFGsiCykCADcCACAEQRBqIAtBEGooAgA2AgAgBEEIaiALQQhqKQIANwIAIAIgCEEURg0BGiAIQRRrIQggBiAEQSRrKAIASA0ACyACIAhqCyAJNgIAIARBEGsgBjYCACAEQQxrIgQgBSkCADcCACAEQQhqIAVBCGooAgA2AgALIANBFGohAyAHIAciCCABSSIEaiEHIAQNAAsMAQsACyACIAFBFGwiBGohAyAKIA5JBEAgACAEaiEQIApBFGwhCSAKQQFqIQdBFCELIAMhBANAIAMgCkEUbCIGaiIFIAYgEGoiBikCADcCACAFQRBqIAZBEGooAgA2AgAgBUEIaiAGQQhqIgopAgA3AgAgBUEEaigCACINIAVBEGsoAgBIBEAgBSgCACERIAshBSAEIQgCfwNAIAggCWoiBiAGQRRrIhIpAgA3AgAgBkEQaiASQRBqKAIANgIAIAZBCGogEkEIaikCADcCACADIAUgCUYNARogBUEUaiEFIAhBFGshCCANIAZBJGsoAgBIDQALIAggCWoLIBE2AgAgBkEQayANNgIAIAZBDGsiBSAKKQIANwIAIAVBCGogCkEIaigCADYCAAsgC0EUayELIARBFGohBCAHIAciCiAOSSIFaiEHIAUNAAsLIANBFGshCCACIAxBFGxBFGsiBGohCSAAIARqIQcDQCAAIAMgAiADQQRqKAIAIgUgAkEEaigCACIGSCIKGyIEKQIANwIAIABBEGogBEEQaigCADYCACAAQQhqIARBCGopAgA3AgAgByAIIAkgCUEEaigCACILIAhBBGooAgAiDkgiDRsiBCkCADcCACAHQRBqIARBEGooAgA2AgAgB0EIaiAEQQhqKQIANwIAIAIgBSAGTkEUbGohAiADIApBFGxqIQMgCEFsQQAgDRtqIQggCUFsQQAgCyAOThtqIQkgB0EUayEHIABBFGohACABQQFrIgENAAsgCEEUaiEBIAxBAXEEfyAAIAIgAyABIAJLIgUbIgQpAgA3AgAgAEEQaiAEQRBqKAIANgIAIABBCGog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ACARIB83AgAgEyAeNwIAIA8gBzYCACAIIA4oAgA2AgAgCSAQKQMANwIAIBIgCykDADcCACAYIAopAwA3AgAgBSAMKQMINwIAIAAgBiACIAMgBBAdIAEgBkF/c2ohASAFCyECIAVBJGohACABQSFPDQALCyAAIQYjAEHADWsiBSQAAkAgASIIQQJJDQBBASEBIAhBAXYhCwJAIAhBCE8EQCAFQQhqIABB7ABByAAgAEH0AGooAgAgAEHQAGooAgBIIgIbaiIBIAAgAEEsaigCACIKIABBCGooAgAiCUhBJGxqIgMgAUEIaigCACADQQhqKAIASCIEGyIAQQhqKQIANwMAIAVBEGogAEEQaikCADcDACAFQRhqIABBGGopAgA3AwAgBUEgaiAAQSBqKAIANgIAIAUgACkCADcDACAFQcQAaiAGQcgAQewAIAIbaiIHIAYgCSAKTEEkbGoiAiABIAQbIAdBCGooAgAgAkEIaigCAEgiChsiCSADIAEgAiAKGyAEGyIBIAlBCGooAgAgAUEIaigCAEgiAxsiAEEgaigCADYCACAFQTxqIABBGGopAgA3AgAgBUE0aiAAQRBqKQIANwIAIAVBLGogAEEIaikCADcCACAFQdAAaiABIAkgAxsiAUEIaikCADcDACAFQdgAaiABQRBqKQIANwMAIAVB4ABqIAFBGGopAgA3AwAgBUHoAGogAUEgaigCADYCACAFIAApAgA3AiQgBSABKQIANwNIIAVBjAFqIAIgByAKGyIAQSBqKAIANgIAIAVBhAFqIABBGGopAgA3AgAgBUH8AGogAEEQaikCADcCACAFQfQAaiAAQQhqKQIANwIAIAUgACkCADcCbCAGIAtBJGwiDmoiACAAQSxqKAIAIgIgAEEIaigCACIESEEkbGoiAyAAQewAQcgAIABB9ABqKAIAIABB0ABqKAIASCIHG2oiASAAIAIgBE5BJGxqIgIgAEHIAEHsACAHG2oiBEEIaigCACACQQhqKAIASCIHGyABQQhqKAIAIANBCGooAgBIIgobIglBCGooAgAhDyAEIAIgASAKGyAHGyINQQhqKAIAIRAgBSAOaiIAQSBqIAEgAyAKGyIBQSBqKAIANgIAIABBGGogAUEYaikCADcCACAAQRBqIAFBEGopAgA3AgAgAEEIaiABQQhqKQIANwIAIAAgASkCADcCACAAIA0gCSAPIBBKIgMbIgEpAgA3AiQgAEHEAGogAUEgaigCADYCACAAQTxqIAFBGGopAgA3AgAgAEE0aiABQRBqKQIANwIAIABBLGogAUEIaikCADcCACAAQegAaiAJIA0gAxsiAUEgaigCADYCACAAQeAAaiABQRhqKQIANwIAIABB2ABqIAFBEGopAgA3AgAgAEHQAGogAUEIaikCADcCACAAIAEpAgA3AkggAEGMAWogAiAEIAcbIgFBIGooAgA2AgAgAEGEAWogAUEYaikCADcCACAAQfwAaiABQRBqKQIANwIAIABB9ABqIAFBCGopAgA3AgAgACABKQIANwJsQQQhAQwBCyAFQSBqIAZBIGooAgA2AgAgBUEYaiAGQRhqKQIANwMAIAVBEGogBkEQaikCADcDACAFQQhqIAZBCGopAgA3AwAgBSAGKQIANwMAIAUgC0EkbCICaiIAIAIgBmoiAikCADcCACAAQQhqIAJBCGopAgA3AgAgAEEQaiACQRBqKQIANwIAIABBGGogAkEYaikCADcCACAAQSBqIAJBIGooAgA2AgALIAEgC0kEQCABQSRsIQIgAUEBaiEDIAEhAANAIAUgAEEkbCIEaiIAIAQgBmoiBCkCADcCACAAQSBqIARBIGooAgA2AgAgAEEYaiAEQRhqKQIANwIAIABBEGogBEEQaikCADcCACAAQQhqIARBCGopAgAiHjcCACAepyIJIABBHGsoAgBIBEAgBEEMaiEKIAApAgAhHiACIQACfwNAIAAgBWoiBCAEQSRrIgcpAgA3AgAgBEEgaiAHQSBqKAIANgIAIARBGGogB0EYaikCADcCACAEQRBqIAdBEGopAgA3AgAgBEEIaiAHQQhqKQIANwIAIAUgAEEkRg0BGiAAQSRrIQAgCSAEQUBqKAIASA0ACyAAIAVqCyAeNwIAIARBHGsgCTYCACAEQRhrIgAgCikCADcCACAAQQhqIApBCGopAgA3AgAgAEEQaiAKQRBqKQIANwIACyACQSRqIQIgAyIAIAtJIgQgAGohAyAEDQALCyAFIAtBJGwiAGohAiAIIAtrIhAgAUsEQCAAIAZqIRMgAUEkbCENIAFBAWohA0EkIQcgAiEEA0AgAiABQSRsIgFqIgAgASATaiIBKQIANwIAIABBIGogAUEgaigCADYCACAAQRhqIAFBGGopAgA3AgAgAEEQaiABQRBqKQIANwIAIABBCGogAUEIaikCACIeNwIAIB6nIg8gAEEcaygCAEgEQCABQQxqIQ4gACkCACEeIAchASAEIQACfwNAIAAgDWoiCiAKQSRrIgkpAgA3AgAgCkEgaiAJQSBqKAIANgIAIApBGGogCUEYaikCADcCACAKQRBqIAlBEGopAgA3AgAgCkEIaiAJQQhqKQIANwIAIAIgASANRg0BGiABQSRqIQEgAEEkayEAIA8gCkFAaigCAEgNAAsgACANagsgHjcCACAKQRxrIA82AgAgCkEYayIAIA4pAgA3AgAgAEEIaiAOQQhqKQIANwIAIABBEGogDkEQaikCADcCAAsgB0EkayEHIARBJGohBCADIgEgEEkiACABaiEDIAANAAsLIAJBJGshASAGIAhBJGxBJGsiAGohAyAAIAVqIQQgBSEAA0AgBiACIAAgAkEIaigCACAAQQhqKAIASCIKGyIHKQIANwIAIAZBCGogB0EIaikCADcCACAGQRBqIAdBEGopAgA3AgAgBkEYaiAHQRhqKQIANwIAIAZBIGogB0EgaigCADYCACADQSBqIAEgBCAEQQhqKAIAIgkgAUEIaigCACINSCIOGyIHQSBqKAIANgIAIANBGGogB0EYaikCADcCACADQRBqIAdBEGopAgA3AgAgA0EIaiAHQQhqKQIANwIAIAMgBykCADcCACABQVxBACAOG2ohASAEQVxBACAJIA1OG2ohBCAAQQBBJCAKG2ohACACQSRBACAKG2ohAiADQSRrIQMgBkEkaiEGIAtBAWsiCw0ACyABQSRqIQMgCEEBcQR/IAYgACACIAAgA0kiCBsiASkCADcCACAGQSBqIAFBIGooAgA2AgAgBkEYaiABQRhqKQIANwIAIAZBEGogAUEQaikCADcCACAGQQhqIAFBCGopAgA3AgAgAkEAQSQgCBtqIQIgAEEkQQAgCBtqBSAACyADRiACIARBJGpGcQ0AEMUBAAsgBUHADWokAAwBCwALIAxBMGokAAvdEgIUfx1+IwBB8AFrIgMkACADQdgBaiABIAIQOgJAAkAgAygC4AEiBUEDTwRAIAVBA3QhCUEAIQEgAygC3AEhBiAFQQFrIgchAgJAAkADQCACIAVPDQEgA0HAAWogBiACQQN0aiICNAIEIhggASAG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A0IANwOAASADQgA3A3ggA0IANwNwIANCADcDaCADQgA3A2AgA0IANwNYIANCADcDUCADQgA3A0ggA0IANwNAIANCADcDOCADQgA3AzAgA0IANwMoIANCADcDICADQgA3AxggA0IANwMQIANCADcDCCADQgA3AwAgA0IANwO4AiADQgA3A7ACIANCADcDqAIgA0IANwOgAiADQgA3A5gCIANCADcDkAIgA0IANwOIAiADQgA3A4ACIANCADcD+AEgA0IANwPwASADQgA3A+gBIANCADcD4AEgA0IANwPYASADQgA3A9ABIANCADcDyAEgA0IANwPAASADQgA3A7gBIANCADcDsAEgA0IANwOoASADQgA3A6ABIANCADcD2AMgA0IANwPQAyADQgA3A8gDIANCADcDwAMgA0IANwO4AyADQgA3A7ADIANCADcDqAMgA0IANwOgAyADQgA3A5gDIANCADcDkAMgA0IANwOIAyADQgA3A4ADIANCADcD+AIgA0IANwPwAiADQgA3A+gCIANCADcD4AIgA0IANwPYAiADQgA3A9ACIANCADcDyAIgA0IANwPAAiADQeADakEAQdAA/AsAQZDZwAAoAgAiDEEDQQJBASACGyABRAAAAAAAAAAAYhsiAkEBayILaiEFIARBFHZBlghrIgRBA2tBGG0iBkEAIAZBAEobIg4gC2shBiAOQQJ0IAJBAnRrQaDZwABqIQhBACECA0AgAyACQQN0aiAGQQBIBHxEAAAAAAAAAAAFIAgoAgC3CzkDACACIAVJIgoEQCAIQQRqIQggBkEBaiEGIAIgCmoiAiAFTQ0BCwtBACEGA0AgBiALaiEFRAAAAAAAAAAAIQFBACECA0ACQCABIAkgAkEDdGorAwAgAyAFIAJrQQN0aisDAKKgIQEgAiALTw0AIAIgAiALSWoiAiALTQ0BCwsgA0HAAmogBkEDdGogATkDACAGIAxJIgIEQCACIAZqIgYgDE0NAQsLRAAAAAAAAPB/RAAAAAAAAOB/IAQgDkFobGoiCkEYayIFQf4PSyITG0QAAAAAAAAAAEQAAAAAAABgAyAFQblwSSIUG0QAAAAAAADwPyAFQYJ4SCIVGyAFQf8HSiIWG0H9FyAFIAVB/RdPG0H+D2sgCkGXCGsgExsiGEHwaCAFIAVB8GhNG0GSD2ogCkGxB2ogFBsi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AgJAAkAgA0EBcQ0AIANBAnFFDQEgASgCACIDIABqIQAgASADayIBQbzfwAAoAgBGBEAgAigCBCIDQQNxQQNHDQEgAiADQX5xNgIEIAEgAEEBcjYCBEG038AAIAA2AgAgAiAANgIADwsgASADEHILAkACQAJAAkACQAJAAkACQCACKAIEIgNBAnFFBEAgAkHA38AAKAIARg0CIAJBvN/AACgCAEYNAyACIANBeHEiAhByIAEgACACaiIAQQFyNgIEIAAgAWogADYCACABQbzfwAAoAgBHDQFBtN/AACAANgIADwsgAiADQX5xNgIEIAEgAEEBcjYCBCAAIAFqIAA2AgALIABBgAJJDQJBHyECIAFCADcCECAAQf///wdNBEAgAEEmIABBCHZnIgJrdkEBcSACQQF0a0E+aiECCyABIAI2AhwgAkECdEGU3MAAaiEDQQEgAnQiBEGw38AAKAIAcQ0DIAMgATYCACABIAM2AhhBsN/AAEGw38AAKAIAIARyNgIADAQLQcDfwAAgATYCAEG438AAQbjfwAAoAgAgAGoiADYCACABIABBAXI2AgRBvN/AACgCACABRgRAQbTfwABBADYCAEG838AAQQA2AgALIABBzN/AACgCAE0NBiAAQSlJDQVBlN3AACEAA0AgASAAKAIAIgJPBEAgASACIAAoAgRqSQ0HCyAAKAIIIQAMAAsACyABQbTfwAAoAgAgAGoiAEEBcjYCBEG838AAIAE2AgBBtN/AACAANgIAIAAgAWogADYCAA8LAn9BrN/AACgCACICQQEgAEEDdnQiA3FFBEBBrN/AACACIANyNgIAIABB+AFxQaTdwABqIgAMAQsgAEH4AXFBlNzAAGoiAkGQAWohACACQZgBaigCAAshAiAAIAE2AgggAiABNgIMIAEgADYCDCABIAI2AggPCwJAAkAgACADKAIAIgMoAgRBeHFGBEAgAyECDAELIABBGSACQQF2a0EAIAJBH0cbdCEEA0AgAyAEQR12QQRxaiIFKAIQIgJFDQIgBEEBdCEEIAIhAyACKAIEQXhxIABHDQALCyACKAIIIgAgATYCDCACIAE2AgggAUEANgIYIAEgAjYCDCABIAA2AggMAgsgBUEQaiABNgIAIAEgAzYCGAsgASABNgIMIAEgATYCCAtB1N/AAEHU38AAKAIAQQFrIgA2AgAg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RKb4EBEREYE/oKCioaIgAqGgoZohAAwBCyAHQYCAwPIDTwRAIAAgACAAIACiIgCiIAAgACAAIACioiAARHzVz1o62eU9okTrnCuK5uVavqCiIAAgAER9/rFX4x3HPqJE1WHBGaABKr+gokSm+BARERGBP6CgokRJVVVVVVXFv6CioCEADAELIAdBgIDAAE8EQCAGIABEAAAAAAAAcEegOQMIIAYrAwgaDAELIAYgAEQAAAAAAABwOKI5AwggBisDCBoLIAZBIGokACAAC6AGAgV8An8jAEEgayIGJAACfAJAAkACQAJAAkAgAL1CIIinQf////8HcSIHQfzDpP8DTwRAIAdB//+//wdLDQEgBkEIaiAAEDMgBisDGCECIAYrAwgiASABoiIAIACiIQMgBigCEEEDcUEBaw4DBAUCAwsgAPwCRQRARAAAAAAAAPA/IAdBnsGa8gNJDQYaC0QAAAAAAADwPyAAIACiIgFEAAAAAAAA4D+iIgKhIgNEAAAAAAAA8D8gA6EgAqEgASABIAEgAUSQFcsZoAH6PqJEd1HBFmzBVr+gokRMVVVVVVWlP6CiIAEgAaIiAiACoiABIAFE1DiIvun6qL2iRMSxtL2e7iE+oKJErVKcgE9+kr6goqCiIABEAAAAAAAAAICioKCgDAULIAAgAKEMBAsgASABIACiIgFESVVVVVVVxT+iIAAgAkQAAAAAAADgP6IgASAAIAOiIABEfNXPWjrZ5T2iROucK4rm5Vq+oKIgACAARH3+sVfjHcc+okTVYcEZoAEqv6CiRKb4EBEREYE/oKCioaIgAqGgoQwDC0QAAAAAAADwPyAARAAAAAAAAOA/oiIEoSIFRAAAAAAAAPA/IAWhIAShIAAgACAAIABEkBXLGaAB+j6iRHdRwRZswVa/oKJETFVVVVVVpT+goiADIAOiIAAgAETUOIi+6fqovaJExLG0vZ7uIT6gokStUpyAT36SvqCioKIgASACoqGgoAwCCyABIAEgAKIiAURJVVVVVVXFP6IgACACRAAAAAAAAOA/oiABIAAgA6IgAER81c9aOtnlPaJE65wriublWr6goiAAIABEff6xV+Mdxz6iRNVhwRmgASq/oKJEpvgQERERgT+goKKhoiACoaChmgwBC0QAAAAAAADwPyAARAAAAAAAAOA/oiIEoSIFRAAAAAAAAPA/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IACFC7UDAgV/An4gA0EITwRAIAAgACADQQN2IgNB0ABsIgRqIAAgA0GMAWwiBWogAxBkIQAgASABIARqIAEgBWogAxBkIQEgAiACIARqIAIgBWogAxBkIQILAn8CQCAAKAIAIgQgASgCACIFRwRAIAQgBUgNAUEADAILIAAoAgQiAyABKAIEIgZHBEAgAyAGSA0BQQAMAgsgATQCDCADrCIJfSAANAIIIASsIgp9fiAKIAE0Agh9IAA0AgwgCX1+fEIAVQwBC0EBCyEDAkACQAJAAkACQCACKAIAIgYgBEcEQCAEIAZODQEMAwsgACgCBCIHIAIoAgQiCEYNASAHIAhIDQILIANFDQIMAwsgAyACNAIMIAesIgl9IAA0AgggBKwiCn1+IAogAjQCCH0gADQCDCAJfX58QgBVcw0CDAELIANFDQELIAIgAQJ/AkAgBSAGRwRAIAUgBkgNAUEADAILIAEoAgQiACACKAIEIgRHBEAgACAESA0BQQAMAgsgAjQCDCAArCIJfSABNAIIIAWsIgp9fiAKIAI0Agh9IAE0AgwgCX1+fEIAVQwBC0EBCyADcxshAAsgAAvFAwILfwF+IABBGGohAiAAIAFBGGxqIQwgACEBA0AgASEDIAIhAQJAAkAgAygCGCIHIAMoAgAiAkcEQCACIAdMDQIgAygCHCEFDAELIAMoAhwiBSADKAIEIgJHBEAgAiAFSg0BDAILIAMoAiAiAiADKAIIIgRHBEAgAiAESA0BDAILIAMoAiQgAygCDE4NAQsgAykCKCENIAMoAiQhCyADKAIgIQkgASADKQIANwIAIAFBEGogA0EQaikCADcCACABQQhqIANBCGopAgA3AgACQCADIAAiAkYNACAIIQQDQAJAAkAgACAEaiICQRhrIgooAgAiBiAHRwRAIAYgB0oNAgwBCyACQRRrKAIAIgYgBUcEQCAFIAZIDQIMAQsgAkEQaygCACIGIAlHBEAgBiAJTA0EDAILIAsgACAEakEMaygCAEgNAQsgAyECDAILIANBGGshAyACIAopAgA3AgAgAkEQaiAKQRBqKQIANwIAIAJBCGogCkEIaikCADcCACAEQRhrIgQNAAsgACECCyACIA03AhAgAiALNgIMIAIgCTYCCCACIAU2AgQgAiAHNgIACyAIQRhqIQggAUEYaiICIAxHDQALC9AJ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IAAgAXwiAUIgiXwiDIUiDkIQiSAOIAsgAEINiSABhSIAfCIBQiCJQv8BhXwiC4UiDkIViSAOIAEgAEIRiYUiACAMIA2FfCIBQiCJfCINhSIMQhCJIAwgASAAQg2JhSIAIAt8IgFCIIl8IguFIgxCFYkgDCABIABCEYmFIgAgDXwiAUIgiXwiDYUiDEIQiSAMIABCDYkgAYUiACALfCIBQiCJfCILhUIViSAAQhGJIAGFIgBCDYkgACANfIUiAEIRiYUgACALfCIAQiCJhSAAhQu4BAICfwR+IwBBIGsiASQAQfjfwAACfkHw38AAKAIAQQFGBEBBgODAACkDACECQfjfwAApAwAMAQsgARC5AUHw38AAQgE3AwBBgODAACABKQMIIgI3AwAgASkDAAsiA0IEfDcDACABQRRqQYiewAApAwAiBDcCACABQYCewAApAwAiBTcCDEGwAkEQENkBIgBFBEBBEEGwAkGQ3MAAKAIAIgBBECAAGxEAAAALIABBADYCECAAQoGAgIAQNwMAIAAgASkCADcCFCAAIAI3AzggACADNwMwIAAgAjcDWCAAIAU3A0AgAEHIAGogBDcDACAAIANCAXw3A1AgAEEcaiABQQhqKQIANwIAIABBJGogAUEQaikCADcCACAAQSxqIAFBGGooAgA2AgAgACACNwN4IAAgA0ICfDcDcCAAIAI3A5gBIAAgA0IDfDcDkAEgAEIANwOgASAAQagBakIANwMAIABBsAFqQgA3AwAgAEEAOwGgAiAAQoGAgIDAADcD0AEgAEKAgICAwAA3A9gBIABCADcD4AEgAEIENwPoASAAQoCAgICAATcD8AEgAEIANwP4ASAAQgE3A4ACIABCgICAgMAANwOIAiAAQgA3A5ACIABCBDcDmAIgAEKthvHYrtyNjT83A8gBIABCgICAgICA4uHAADcDwAEgAEKAgICAgICA+D83A7gBIABB6ABqIAQ3AwAgACAFNwNgIAAgBTcDgAEgAEGIAWogBDcDACABQSBqJAAgAEEQaguuAwEEfyABQYACTwRAQR8hAyAAQgA3AhAgAUH///8HTQRAIAFBJiABQQh2ZyICa3ZBAXEgAkEBdGtBPmohAwsgACADNgIcIANBAnRBlNzAAGohAgJAQQEgA3QiBEGw38AAKAIAcUUEQCACIAA2AgAgACACNgIYQbDfwABBsN/AACgCACAEcjYCAAwBCwJAAkAgASACKAIAIgQoAgRBeHFGBEAgBCECDAELIAFBGSADQQF2a0EAIANBH0cbdCEDA0AgBCADQR12QQRxaiIFKAIQIgJFDQIgA0EBdCEDIAIhBCACKAIEQXhxIAFHDQALCyACKAIIIgEgADYCDCACIAA2AgggAEEANgIYIAAgAjYCDCAAIAE2AggPCyAFQRBqIAA2AgAgACAENgIYCyAAIAA2AgwgACAANgIIDwsCf0Gs38AAKAIAIgJBASABQQN2dCIEcUUEQEGs38AAIAIgBHI2AgAgAUH4AXFBpN3AAGoiAgwBCyABQfgBcUGU3MAAaiIBQZABaiECIAFBmAFqKAIACyEBIAIgADYCCCABIAA2AgwgACACNgIMIAAgATYCCAv6AgIEfwF+IwBBIGsiBCQAAkAgA0UEQCAAQQhqQYiewAApAwA3AgAgAEGAnsAAKQMANwIADAELIAACfwJAAkACQAJAAkAgAa0CfyADQQ9PBEAgA0H/////AUsNAkF/IANBA3RBB25BAWtndkEBagwBC0EEIANBCHFBCGogA0EESRsLIgWtfiIIQiCIpw0BIAJBAWsiASAIp2oiAyABSQ0BIAVBCGoiBiADQQAgAmtxIgdqIgMgBkkNASADQYCAgIB4IAJrSw0BIAMNAiACIQEMAwsQvQEgACAEKQMYNwIEIABBADYCAAwFCxC9ASAEKAIMIQEgBCgCCAwDCyADIAIQ2QEiAUUNAQsgASAHaiEBIAYEQCABQf8BIAb8CwALIAAgBUEBayICNgIEIAAgATYCACAAIAIgBUEDdkEHbCACQQhJG603AggMAgsgAiADQZDcwAAoAgAiAEEQIAAbEQAAAAs2AgQgAEEANgIAIAAgATYCCAsgBEEgaiQAC+cCAQV/AkAgAUHN/3tBECAAIABBEE0bIgBrTw0AIABBECABQQtqQXhxIAFBC0kbIgRqQQxqEBMiAkUNACACQQhrIQECQCAAQQFrIgMgAnFFBEAgASEADAELIAJBBGsiBSgCACIGQXhxIAIgA2pBACAAa3FBCGsiAiAAQQAgAiABa0EQTRtqIgAgAWsiAmshAyAGQQNxBEAgACADIAAoAgRBAXFyQQJyNgIEIAAgA2oiAyADKAIEQQFyNgIEIAUgAiAFKAIAQQFxckECcjYCACABIAJqIgMgAygCBEEBcjYCBCABIAIQdAwBCyABKAIAIQEgACADNgIEIAAgASACajYCAAsCQCAAKAIEIgFBA3FFDQAgAUF4cSICIARBEGpNDQAgACAEIAFBAXFyQQJyNgIEIAAgBGoiASACIARrIgRBA3I2AgQgACACaiICIAIoAgRBAXI2AgQgASAEEHQLIABBCGohAwsgAwvcAgEEfyAAKAIUIgIgACgCDEYEQCAAQQxqQci6wAAQmgELIAAoAhAgAkECdGogATYCACAAIAJBAWo2AhQgACgCBCIEIAFBKGxqIgUoAgAhAwJAAkACQAJAIAUoAgQiAkF/RgRAIAUoAggiAkF/Rw0BIANBf0cNAiAAQX82AjBBfw8LIAQgAkEobGogAzYCACADQX9GDQIMAwsgBCACQShsaiADNgIAIANBf0YNAQwCCyAFLQAkQQFxBEAgBCAAKAI0IgBBKGxqIgJCfzcCBCACQQA6ACQgAiADNgIAIAEgBCADQShsaiICKAIERwRAIAIgADYCCCAADwsgAiAANgIEIAAPCyABIAQgA0EobGoiACgCBEcEQCAAQX82AghBfw8LIABBfzYCBEF/DwsgACACNgIwIAIPCyABIAQgA0EobGoiACgCBEcEQCAAIAI2AgggAg8LIAAgAjYCBCACC9wCAQR/IAAoAhQiAiAAKAIMRgRAIABBDGpByLrAABCaAQsgACgCECACQQJ0aiABNgIAIAAgAkEBajYCFCAAKAIEIgQgAUEkbGoiBSgCACEDAkACQAJAAkAgBSgCBCICQX9GBEAgBSgCCCICQX9HDQEgA0F/Rw0CIABBfzYCLEF/DwsgBCACQSRsaiADNgIAIANBf0YNAgwDCyAEIAJBJGxqIAM2AgAgA0F/Rg0BDAILIAUtACBBAXEEQCAEIAAoAjAiAEEkbGoiAkJ/NwIEIAJBADoAICACIAM2AgAgASAEIANBJGxqIgIoAgRHBEAgAiAANgIIIAAPCyACIAA2AgQgAA8LIAEgBCADQSRsaiIAKAIERwRAIABBfzYCCEF/DwsgAEF/NgIEQX8PCyAAIAI2AiwgAg8LIAEgBCADQSRsaiIAKAIERwRAIAAgAjYCCCACDwsgACACNgIEIAILhAMBBH8CQAJAAkAgAUGAAk8EQCAAKAIYIQMCQAJAIAAgACgCDCIBRgRAIABBFEEQIAAoAhQiARtqKAIAIgINAUEAIQEMAgsgACgCCCICIAE2AgwgASACNgIIDAELIABBFGogAEEQaiABGyEEA0AgBCEFIAIiAUEUaiABQRBqIAEoAhQiAhshBCABQRRBECACG2ooAgAiAg0ACyAFQQA2AgALIANFDQICQCAAKAIcIgJBAnRBlNzAAGoiBCgCACAARwRAIAMoAhAgAEYNASADIAE2AhQgAQ0DDAQLIAQgATYCACABRQ0EDAILIAMgATYCECABDQEMAgsgACgCDCICIAAoAggiAEcEQCAAIAI2AgwgAiAANgIIDwtBrN/AAEGs38AAKAIAQX4gAUEDdndxNgIADwsgASADNgIYIAAoAhAiAgRAIAEgAjYCECACIAE2AhgLIAAoAhQiAEUNACABIAA2AhQgACABNgIYDwsPC0Gw38AAQbDfwAAoAgBBfiACd3E2AgALwgIBAX8jAEGQAWsiAiQAAkACQAJAIAFFBEAgAEUNASAAQQhrIgEoAgBBAUcNAiACQcgAaiAAQcgA/AoAACABQQA2AgACQCABQX9GDQAgAEEEayIAIAAoAgBBAWsiADYCACAADQAgAUHQABC0AQsgAkFAayACQYgBaikDADcDACACQThqIAJBgAFqKQMANwMAIAJBMGogAkH4AGopAwA3AwAgAkEoaiACQfAAaikDADcDACACQSBqIAJB6ABqKQMANwMAIAJBGGogAkHgAGopAwA3AwAgAkEQaiACQdgAaikDADcDACACIAIpA1A3AwggAkEIahCpAQwDCyAARQ0AIABBCGsiACAAKAIAQQFrIgE2AgAgAiAANgJIIAENAiACQcgAahDCAQwCCxDmAQALQdCwwABBPxDnAQALIAJBkAFqJAALkAMBAn8gACABaiECAkACQCAAKAIEIgNBAXENACADQQJxRQ0BIAAoAgAiAyABaiEBIAAgA2siAEG838AAKAIARgRAIAIoAgQiA0EDcUEDRw0BIAIgA0F+cTYCBCAAIAFBAXI2AgRBtN/AACABNgIAIAIgATYCAAwCCyAAIAMQcgsCQAJAAkAgAigCBCIDQQJxRQRAIAJBwN/AACgCAEYNAiACQbzfwAAoAgBGDQMgAiADQXhxIgIQciAAIAEgAmoiAUEBcjYCBCAAIAFqIAE2AgAgAEG838AAKAIARw0BQbTfwAAgATYCAA8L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mpmZmZmZyT+iohC1ASErIwBBEGsiASQAAkAgK70iQEL///////////8AgyI+QoCAgICAgID4P1QNACA+QoCAgICAgIDwxwBaBEAgPkKBgICAgICA+P8AWg0BIEBCP4ciPUL///////////8AhSE/ID1Cf4UhPQwBCyA+QguGQoCAgICAgICAgH+EIT0CQEH+CCA+QjSIp2siBEHAAHFFBEAgBEUNASA9QQAgBGtBP3GthkIAIARBP3GtIj6IhCE/ID0gPoghPQwBCyA9IARBP3GtiCE/QgAhPQsgASA/NwMAIAEgPTcDCEIAIAEpAwAiPn0gPiBAQgBTIgQbIT1CACABKQMIIj8gPkIAUq18fSA/IAQbIT8LIAYgPTcDACAGID83AwggAUEQaiQAIAtEAAAAAAAA8D9EAAAAAAAA8D8gKkT8qfHSTWJQP6KbIiwgLEQAAAAAAADwP2MbICwgLGIb/AI2ArABIAtCAEL///////////8AIA4pAxhCgICAgICAgICAfyArRAAAAAAAAODHZiIBGyArRP///////99HZCIEGyArICtiIgYbNwOIASALQgBCfyAOKQMQQgAgARsgBBsgBhs3A4ABIAlBBBDZASIHBEAgByEBIAMhBANAIAFBBGogKiACKwMAIitEAAAAAAAAAACiIAJBCGorAwAiLKCiELUB/AI2AgAgASAqICsgLEQAAAAAAAAAAKKhohC1AfwCNgIAIAJBEGohAiABQQhqIQEgBEEBayIEDQALIA5B6ABqIAcgAxA6AkACQCAOKAJwIgZBA0kNACAGQQFrIQFBACEDIAYhBCAOKAJsIgohAkIAIT4DQCABIAZPDQIgDiAKIAFBA3RqIgE0AgQiPSACQQRqNAIAIj99ID1CP4cgP0I/h30gPSA/VK19IAI0AgAiPSABNAIAIj98IkAgPSBAVq0gPUI/hyA/Qj+HfHwQrgEgDikDACI9IEF8IkEgPVStIA4pAwggPnx8IT4gAkEIaiECIAMiAUEBaiEDIARBAWsiBA0ACyA+QgBZDQAgCiAGQQN0IgFqIQRBACECIAZBAXYiA0EBRwRAIANB/v///wdxIQ1BACEDA0AgASAKakEIayIMKQIAIT0gDCADIApqIgwpAgA3AgAgDCA9NwIAIAxBCGoiDCkCACE9IAwgBCACQf7///8Bc0EDdGoiDCkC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CyAOKAKoASAEQcgAbGoiASAzOQMwIAEgMjkDKCABIC45AyAgASAxOQMYIAEgMDkDECABIDk5AwggASA6OQMAIAEgDikDsAE3AzggAUFAayAOQbgBaigCADYCACAOIARBAWo2AqwBIAcgHhC0ASAKIAogD0kiAWohAiAKIQYgAQ0BDAYLC0EIIB5B7JvAABDbAQALIAEgBEGwnsAAELIBAAtBCCAWQeybwAAQ2wEACyABIBFBsJ7AABCyAQALDAoLIA4oAqABIgEgDigCmAFGBEAgDkGYAWpB3JvAABCgAQsgDigCnAEgAUEMbGoiAiAOKQKkATcCACACQQhqIA5BrAFqKAIANgIAIA4gAUEBajYCoAEgISAIICFLIgFqISEgAQ0ACwwHCyAKIAFB7JrAABDbAQALIAMgAkHcmsAAENsBAAtBACEBIBNFDQFBASEDIBNBAUYNAiAfKAIAIQIgGysDACEqIBsrAwghKyAEBH8gCQUgDkGAAWpBnJvAABCaASAOKAKEAQsgAjYCACAOQQE2AogBIA4oApQBIgAgDigCjAFGBEAgDkGMAWpBrJvAABCZAQsgDigCkAEgAEEEdGoiACArOQMIIAAgKjkDAEEAIQkgAiAXSQ0DCyACIBdBvJvAABCyAQALIAEgE0H8msAAELIBAAsgAyATQYybwAAQsgEACyAJICBBzJvAABDbAQALIA5B8ABqIgEgDkGIAWooAgA2AgAgDiAOKQKAATcDaCALKALEASICBEAgCygCyAEgAkECdBC0AQsgC0HEAWoiAiAOKQNoNwIAIAJBCGogASgCADYCACALKALQASIBBEAgCygC1AEgAUEEdBC0AQsgC0HQAWoiASAOKQKMATcCACABQQhqIA5BlAFqKAIANgIAIAsoAtwBIgEEQCALKALgASABELQBCyALQdwBaiIBIA4pAkQ3AgAgAUEIaiAOQcwAaigCADYCACALQegBahCTASALQfABaiAOQUBrKAIANgIAIAsgDikCODcC6AEgCygC+AEhAyALKAL8ASIHBEBBACEJA0AgAyAJQQxsaiIEKAIEIQYgBCgCCCIBBEAgBkE8aiECA0AgAkEEaygCACIKBEAgAigCACAKQQR0ELQBCyACQcgAaiECIAFBAWsiAQ0ACwsgBCgCACIBBEAgBiABQcgAbBC0AQsgCUEBaiIJIAdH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IAxBEGokAA8LEOYBCwALEOgBAAu5AQIDfwJ+IwBBMGsiAiQAIAEoAgBBgICAgHhGBEAgASgCDCACQRRqIgRBADYCACACQoCAgIAQNwIMKAIAIgMpAgAhBSADKQIIIQYgAiADKQIQNwIoIAIgBjcCICACIAU3AhggAkEMakG4z8AAIAJBGGoQWxogAkEIaiAEKAIAIgM2AgAgAiACKQIMIgU3AwAgAUEIaiADNgIAIAEgBTcCAAsgAEGs0MAANgIEIAAgATYCACACQTBqJAALkQEBBH8gACgCKCIBBEAgACgCLCABQQN0ELQBCyAAKAI4IQMgACgCPCIEBEAgA0EgaiEBA0AgAUEQaygCACICBEAgAUEMaygCACACQQJ0ELQBCyABQQRrKAIAIgIEQCABKAIAIAJBAnQQtAELIAFBKGohASAEQQFrIgQNAAsLIAAoAjQiAARAIAMgAEEobBC0AQsLiwEBAn8gA0EITwRAIAAgACADQQN2IgNBkAFsIgRqIAAgA0H8AWwiBWogAxCqASEAIAEgASAEaiABIAVqIAMQqgEhASACIAIgBGogAiAFaiADEKoBIQILIAAgAiABIABBCGooAgAiACABQQhqKAIAIgFIIgMgASACQQhqKAIAIgJIcxsgAyAAIAJIcxsLiwEBAn8gA0EITwRAIAAgACADQQN2IgNB0ABsIgRqIAAgA0GMAWwiBWogAxCrASEAIAEgASAEaiABIAVqIAMQqwEhASACIAIgBGogAiAFaiADEKsBIQILIAAgAiABIABBBGooAgAiACABQQRqKAIAIgFIIgMgASACQQRqKAIAIgJIcxsgAyAAIAJIcxsLiQEBAn8gA0EITwRAIAAgACADQQN2IgNBBXQiBGogACADQThsIgVqIAMQrAEhACABIAEgBGogASAFaiADEKwBIQEgAiACIARqIAIgBWogAxCsASECCyAAIAIgASAAQQRqKAIAIgAgAUEEaigCACIBSCIDIAEgAkEEaigCACICSHMbIAMgACACSHMbC5EBAQN/IwBBEGsiASQAAkACQCAABEAgAEEQayICIAIoAgBBAWoiAzYCACADRQ0BIAAoAgANAiAAQX82AgAgASACNgIMIAEgADYCCCABIABBEGoiAzYCBCADEH0gAEEANgIAIAIgAigCAEEBayIANgIAIABFBEAgAUEMahDDAQsgAUEQaiQADwsQ5gELAAsQ6AEAC24BBn4gACADQv////8PgyIFIAFC/////w+DIgZ+IgcgBiADQiCIIgZ+IgggBSABQiCIIgl+fCIFQiCGfCIKNwMAIAAgByAKVq0gBiAJfiAFIAhUrUIghiAFQiCIhHx8IAEgBH4gAiADfnx8NwMIC4cBAgJ/An4jAEEgayICJAACfyAAKAIAQYCAgIB4RwRAIAEoAgAgACgCBCAAKAIIIAEoAgQoAgwRBAAMAQsgASgCBCEDIAEoAgAgACgCDCgCACIAKQIAIQQgACkCCCEFIAIgACkCEDcCGCACIAU3AhAgAiAENwIIIAMgAkEIahBbCyACQSBqJAALagEBfwJ/An8CQCADKAIEBEAgAygCCCIERQRAIAINAkEADAQLIAMoAgAgBCABIAIQjwEMAgsgAg0AQQAMAgsgAiABENkBCyIDIAEgAxshASADRQshAyAAIAI2AgggACABNgIEIAAgAzYCAAsSACMAQTBrIgAkACAAQTBqJAALawEBfyMAQTBrIgMkACADIAE2AgQgAyAANgIAIANBAjYCDCADQfzYwAA2AgggA0ICNwIUIAMgA61CgICAgJAChDcDKCADIANBBGqtQoCAgICQAoQ3AyAgAyADQSBqNgIQIANBCGogAhDQAQALVgEBfgJAIANBwABxRQRAIANFDQEgAiADQT9xrSIEhiABQQAgA2tBP3GtiIQhAiABIASGIQEMAQsgASADQT9xrYYhAkIAIQELIAAgATcDACAAIAI3AwgLXQECfwJAIABBBGsoAgAiAkF4cSIDQQRBCCACQQNxIgIbIAFqTwRAIAJBACADIAFBJ2pLGw0BIAAQQQ8LQZjOwABBLkHIzsAAEMABAAtB2M7AAEEuQYjPwAAQwAEAC2MCAn4BfyAARP///////98/IACmoCIAvSIBQjSIp0H/D3EiA0GyCE0EfEJ/QoCAgICAgICAgH9CgICAgICAgHggA0H/B2uthyADQf8HSRsiAiACQn+FIAGDUBsgAYO/BSAACwtaAQN/IAFBGGwhAgJAIAFB1arVKk0EQCACRQRAQQQhA0EAIQEMAgtBBCEEIAJBBBDZASIDDQELIAQgAkG4vsAAENsBAAsgAEEANgIIIAAgAzYCBCAAIAE2AgALTAEBfyMAQSBrIgIkACACQRhqIAFBEGopAgA3AwAgAkEQaiABQQhqKQIANwMAIAIgASkCADcDCCAAQey2wAAgAkEIahBbIAJBIGokAAtMAQF/IwBBIGsiAiQAIAJBGGogAUEQaikCADcDACACQRBqIAFBCGopAgA3AwAgAiABKQIANwMIIABBuM/AACACQQhqEFsgAkEgaiQAC1kBAn8jAEEQayIBJAAgAUEAOgAPQQFBARDZASICRQRAQQFBAUGQ3MAAKAIAIgBBECAAGxEAAAALIAAgAUEPaq03AwAgACACrTcDCCACQQEQtAEgAUEQaiQAC0gBAX8gACgCACAAKAIIIgNrIAJJBEAgACADIAIQhAEgACgCCCEDCyACBEAgACgCBCADaiABIAL8CgAACyAAIAIgA2o2AghBAAs/AAJAAn8gAUEJTwRAIAEgABBvDAELIAAQEwsiAUUNACABQQRrLQAAQQNxRQ0AIABFDQAgAUEAIAD8CwALIAELSAEBfyAAKAIAIAAoAggiA2sgAkkEQCAAIAMgAhCUASAAKAIIIQMLIAIEQCAAKAIEIANqIAEgAvwKAAALIAAgAiADajYCCEEACzoBAX8jAEEgayIAJAAgAEEANgIYIABBATYCDCAAQejRwAA2AgggAEIENwIQIABBCGpB8NHAABDQAQALVQECfyABKAIEIQIgASgCACEDQQhBBBDZASIBRQRAQQRBCEGQ3MAAKAIAIgBBECAAGxEAAAALIAEgAjYCBCABIAM2AgAgAEGc0MAANgIEIAAgATYCAAvQAgACQCAAIAJNBEAgASACSw0BIAAgAU0NASMAQTBrIgIkACACIAE2AgQgAiAANgIAIAJBAjYCDCACQejXwAA2AgggAkICNwIUIAIgAkEEaq1CgICAgJAChDcDKCACIAKtQoCAgICQAoQ3AyAgAiACQSBqNgIQIAJBCGogAxDQAQALIwBBMGsiASQAIAEgAjYCBCABIAA2AgAgAUECNgIMIAFBjNjAADYCCCABQgI3AhQgASABQQRqrUKAgICAkAKENwMoIAEgAa1CgICAgJAChDcDICABIAFBIGo2AhAgAUEIaiADENABAAsjAEEwayIAJAAgACACNgIEIAAgATYCACAAQQI2AgwgAEG018AANgIIIABCAjcCFCAAIABBBGqtQoCAgICQAoQ3AyggACAArUKAgICAkAKENwMgIAAgAEEgajYCECAAQQhqIAMQ0AEAC0IBAX8jAEEgayIDJAAgA0EANgIQIANBATYCBCADQgQ3AgggAyABNgIcIAMgADYCGCADIANBGGo2AgAgAyACENABAAs4AAJAIAJBgIDEAEYNACAAIAIgASgCEBECAEUNAEEBDwsgA0UEQEEADwsgACADQQAgASgCDBEEAAs2AQF/IAAoAgAiAEEQahCpAQJAIABBf0YNACAAIAAoAgRBAWsiATYCBCABDQAgAEHQABC0AQsLNQEBfyAAKAIAIgBBIGoQTwJAIABBf0YNACAAIAAoAgRBAWsiATYCBCABDQAgAEGwAhC0AQsLNwEBfyMAQSBrIgEkACABQQA2AhggAUEBNgIMIAFBlNPAADYCCCABQgQ3AhAgAUEIaiAAENABAAs6AQF/IwBBIGsiACQAIABBADYCGCAAQQE2AgwgAEHo08AANgIIIABCBDcCECAAQQhqQfDTwAAQ0AEACzcBAX8jAEEgayIBJAAgAUEANgIYIAFBATYCDCABQfjWwAA2AgggAUIENwIQIAFBCGogABDQAQALNwEBfyMAQSBrIgEkACABQQA2AhggAUEBNgIMIAFBnNbAADYCCCABQgQ3AhAgAUEIaiAAENABAAukAwEGfyMAQRBrIgMkAEHw28AALQAAQQNHBEAgA0EBOgAPIANBD2ohACMAQSBrIgEkAAJAAkACQAJAAkACQAJAQfDbwAAtAABBAWsOAwIEAQALQfDbwABBAjoAACAALQAAIABBADoAAEUNAiMAQSBrIgAkAAJAAkBB7N/AACgCAEH/////B3EEQEHk38AAKAIADQELQdjfwAAoAgBFBEBB4N/AACgCACECQeDfwABBkK7AADYCAEHc38AAKAIAIQRB3N/AAEEBNgIAAkAgBEUNACACKAIAIgUEQCAEIAURAwALIAIoAgQiBUUNACACKAIIGiAEIAUQtAELIABBIGokAAwCCwALIABBADYCGCAAQQE2AgwgAEGE0MAANgIIIABCBDcCECAAQQhqQYzQwAAQ0AEAC0Hw28AAQQM6AAALIAFBIGokAAwECyABQQA2AhggAUEBNgIMIAFB1K7AADYCCAwCC0Gcr8AAEOQBAAsgAUEANgIYIAFBATYCDCABQZSvwAA2AggLIAFCBDcCECABQQhqQaCewAAQ0AEACwsgA0EQaiQACyYBAX9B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AgA3AgAgASAmNwIAIAEpAgghJiABIAUgAEH+////AXNBA3RqIgEpAgA3AgggASAmNwIAIABBAmoiACACRw0ACwsgBkECcUUNACAKIABBA3RqIgEpAgAhJiABIAUgAEF/c0EDdGoiACkCADcCACAAICY3AgALIA0gBjYCCCANIAo2AgQgDSAENgIAQQEhDCADQQE2AugBIAMgDTYC5AEgA0EBNgLgAQwICwNAIAshACABIQsgACgCCCENIAAoAgQhDCAKIQEgCSEFAkACQANAAkAgBSEAIAEhBSADQZwCaiAMIA0gACgCBCAAKAIIED0CQAJAAkAgAygCpAIiB0EDTwRAIAdBA3QhFEIAISdBACECIAMoAqACIQBCACEpIAdBAWsiBCEBQQAhBgNAIAEgB08NBSADQaABaiAAIAFBA3RqIgg0AgQiKCAAIAJqIgFBBGo0AgAiJn0gKEI/hyAmQj+HfSAmIChWrX0gATQCACIqIAg0AgAiKHwiJiAmICpUrSAqQj+HIChCP4d8fBCuASADKQOgASImICd8IicgJlStIAMpA6gBICl8fCEpIAYiAUEBaiEGIBQgAkEIaiICRw0ACyAnICmEQgBSDQELIAMoApwCIghFDQIgAygCoAIhAAwBC0IAISlBACEBIAMoApwCIQhCACEnQQAhAgNAIAQgB08NBSADQZABaiAAIARBA3RqIgY0AgQiKCAAIAFqIgRBBGo0AgAiJn0gKEI/hyAmQj+HfSAmIChWrX0gBDQCACIqIAY0AgAiKHwiJiAmICpUrSAqQj+HIChCP4d8fBCuASADKQOQASImICl8IikgJlStIAMpA5gBICd8fCEnIAIiBEEBaiECIBQgAUEIaiIBRw0ACwJAICdCAFkNACAAIBRqIQZBACEBIAdBAXYiAkEBRwRAIAJB/v//P3EhBANAIAYgAUF/c0EDdGoiAikCACEmIAIgACABQQN0aiICKQIANwIAIAIgJjcCACACKQIIISYgAiAGIAFB/v///wFzQQN0aiICKQIANwIIIAIgJjcCACABQQJqIgEgBEcNAAsLIAdBAnFFDQAgACABQQN0aiICKQIAISYgAiAGIAFBf3NBA3RqIgEpAgA3AgAgASAmNwIACyADQfgBaiAAIAAgFGpBABAgIAhFDQELIAAgCEEDdBC0AQsgBUEAQQwgBSATRiIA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aiACcSEBDAALAAsgDSEAA0AgACgCACIBBEAgAEEEaigCACABQQN0ELQBCyAAQQxqIQAgDEEBayIMDQALCyADKALgASIARQ0AIA0gAEEMbBC0AQsgFyEAIBhBBE8NAQsLIAMoAsQBIglFBEBBASECQQAhCgwBCyADKALAASEFIAlBBHQiCkEIENkBIgwEQEEAIQIgCUEBRwRAIAlBfnEhBCAMIQAgBSEBA0AgACABKQMANwMAIABBCGogAUEMaikCADcDACAAQRhqIAFBJGopAgA3AwAgAEEQaiABQRhqKQMANwMAIABBIGohACABQTBqIQEgBCACQQJqIgJHDQALCyAJQQFxBEAgDCACQQR0aiIBIAUgAkEYbGoiACkCDDcDCCABIAApAwA3AwALIAogDGohCyAMQRBqIgchBkEBIQEgDCEEA0AgBCEAIAYhBCABQQNqIQECQCAAKAIMIgJFDQAgACgCCCEFAkAgAkEMbCIXQQxrIghBDG4iAEEDcUEDRgRAIAUhAAwBC0EAIABBAWpBA3FrIQYgBSECA0AgASACQQhqKAIAQQF0akEBaiEBIAJBDGoiACECIAZBAWoiBg0ACwsgCEEkSQ0AIAUgF2ohAgNAIAEgAEEIaigCAEEBdGogAEEUaigCAEEBdGogAEEgaigCAEEBdGogAEEsaigCAEEBdGpBBGohASAAQTBqIgAgAkcNAAsLQQAhAiAEQQBBECAEIAtGIgAbaiEGIABFDQALDAILQQggCkHsm8AAENsBAAtBCCEHQQghC0EAIQlBCCEMQQEhAQsgAUECdCEAAkACQCABQf////8DSw0AIABB/P///wdLDQACQAJAIABFBEAgA0EANgKkAiADQoCAgIDAADcCnAIMAQtBBCEiIABBBBDZASIGRQ0CIANBADYCpAIgAyAGNgKgAiADIAE2ApwCIAENAQsgA0GcAmpBoKLAABCaASADKAKgAiEGCyAGIAk2AgAgA0EBNgKkAgJAAkAgAkUEQEEBIQIgDCEIDAELIB8gAykCnAI3AgAgH0EIaiADQaQCaigCADYCAAwBCwNAIAghACAHIQggACgCDCEEIAAoAgghCSAAKQMAIianIQUgAygCnAIiACACRgRAIANBnAJqQbCiwAAQmgEgAygCnAIhAAsgAygCoAIiASACQQJ0aiAFNgIAIAMgAkEBaiIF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CSALQf////8DSw0EIAVB/P///wdLDQQgA0EUaigCACEMAkAgBUUEQEEEIQ9BACEEDAELQQQhCSALIQQgBUEEENkBIg9FDQULIAUEQCAPIAwgBfwKAAALIANBJGooAgAiDkECdCEQIA5B/////wNLDQMgEEH8////B0sNAyADQSBqKAIAIRUCQCAQRQRAQQQhDEEAIQUMAQtBBCETIA4hBSAQQQQQ2QEiDEUNBAsgEARAIAwgFSAQ/AoAAAsgAygCAA0BQgAMAgtBAEEAQdCewAAQsgEACyADKwMIISZCAQshIiABRQRAIAJBDGpB4J7AABCjASACKAIQIQYLIAYgJjkDCCAGICI3AwAgBiAONgIkIAYgDDYCICAGIAU2AhwgBiALNgIYIAYgDzYCFCAGIAQ2AhAgAkEBNgIUIAhBAkkNAyACQeABaiEWQQEhBANAIA0pAxghI0EAIQlBACEGAkAgDSgCPCIIRQ0AIAhBAUYNACAjQuuH1oXoyKHk4QB9IiJCHoggIoVCucuT59Htkay/f34iIkIbiCAihULro8SZsbeS6JR/fiIiQiqIICJCC4iFukQAAAAAAACgPKIiKEQAAAAAAAAAAGQgKEQAAAAAAADwPyAIuCIpoyInY3ENACAIQQFrIQcgJyApICmjICcgJ6AiKqKgISZBASEGA0AgJyAoYyAmIChkcQ0BIAZBAWohBiAHuCErIAdBAWsiASEHICYiJyAqICsgKaOioCEmIAENAAtBACEGCyANICNCqvDT9K/uvLc8fCIiNwMYICJCHoggIoVCucuT59Htkay/f34iIkIbiCAihULro8SZsbeS6JR/fiIiQiqIICJCC4iFukQAAAAAAACgPKIhKSAGQQFqIQVEAAAAAAAA8D8gCCAIQQFLayILuCIqoyImICagIStEAAAAAAAAAAAhKEEAIQFBACEHA0AgJiEnIAcgCCAHIAhLGyEDAkADQCADIAdGBEAgASEDDAILIAUgB0EBaiIHRg0ACyAHQQFrIQMgKCApYyAnIClkcQ0AIAEgAyAJGyEBICcgKyALIAlruCAqo6KgISYgCUEBaiEJICchKAwBCwsCQAJAAkACQAJAAkACQAJAIAYgCEkEQCANKAI4IgsgBkEobGoiBkEYaigCACIOQQJ0IRFBACEJAkACQCAOQf////8DSw0AIBFB/P///wdLDQAgBkEUaigCACEBAkAgEUUEQEEEIQxBACEQDAELQQQhCSAOIRAgEUEEENkBIgxFDQELIBFFIgdFBEAgDCABIBH8CgAACyAGQSRqKAIAIgFBAnQhCUEAIQUgAUH/////A0sNASAJQfz///8HSw0BIAZBIGooAgAhDwJAIAlFBEBBBCEYQQAhFQwBC0EEIQUgASEVIAlBBBDZASIYRQ0CCyAJRSIeRQRAIBggDyAJ/AoAAAtCACEiIAYoAgAEQEIBISIgBisDCCEmCyACIAE2AjwgAiAYNgI4IAIgFTYCNCACIA42AjAgAiAMNgIsIAIgEDYCKCACICY5AyAgAiAiNwMYIAMgCE8NBSALIANBKGxqIgVBGGooAgAiCEECdCEDQQAhDyAIQf////8DSw0DIANB/P///wdLDQMgBUEUaigCACEGAkAgA0UEQEEEIRlBACETDAELQQQhDyAIIRMgA0EEENkBIhlFDQQLIANFIh9FBEAgGSAGIAP8CgAACyAFQSRqKAIAIgtBAnQhFEEAIQYgC0H/////A0sNBCAUQfz///8HSw0EIAVBIGooAgAhCgJAIBRFBEBBBCEaQQAhDwwBC0EEIQYgCyEPIBRBBBDZASIaRQ0FCyAURSIgRQRAIBogCiAU/AoAAAtCACEiIAUoAgAEQEIBISIgBSsDCCEmCyACIAs2AmQgAiAaNgJgIAIgDzYCXCACIAg2AlggAiAZNgJUIAIgEzYCUCACICY5A0ggAiAiNwNAIAIgDjYCiAICQCAOQQFNBEACfyAORQRAQQQhCkEADAELIBFBBBDZASIKRQ0JQQELISEgB0UEQCAKIAwgEfwKAAALAkAgCUUEQEEEIQdBACERDAELIAEhESAJQQQQ2QEiB0UNCgsgHkUEQCAHIBggCfwKAAALAkAgA0UEQEEEIQlBACEFDAELIAghBSADQQQQ2QEiCUUNCwsgH0UEQCAJIBkgA/wKAAALAkAgFEUEQEEEIQNBACEGDAELIAshBiAUQQQQ2QEiA0UNDAsgIEUEQCADIBogFPwKAAALIAIgCzYChAIgAiADNgKAAiACIAY2AvwBIAIgCDYC+AEgAiAJNgL0ASACIAU2AvABIAJCADcD4AEgAiABNgLcASACIAc2AtgBIAIgETYC1AEgAiAONgLQASACIAo2AswBIAIgITYCyAEgAkIANwO4AQwBCyANICNCwZeCkbja5KwlfSIiNwMYIAJEzczMzMzM7D9EmpmZmZmZuT8gIkIeiCAihUK5y5Pn0e2RrL9/fiIiQhuIICKFQuujxJmxt5LolH9+IiJCKoggIkILiIW6RAAAAAAAAKA8oiInICdEmpmZmZmZuT9jGyInICdEzczMzMzM7D9kGyAOQQFruKIQtQH8AzYCjAIgDkH/////A2oiBUEDcSEBIAwoAgAhB0EAIQYgBUH/////A3FBAWtBA08EQCAMQRBqIQMgBUH8////A3EhBQNAIAcgA0EMaygCACIIIAcgCEobIgggA0EIaygCACILIAggC0obIgggA0EEaygCACILIAggC0obIgggAygCACILIAggC0obIQcgA0EQaiEDIAUgBkEEaiIGRw0ACwsgAQRAIAwgBkECdGpBBGohAwNAIAcgAygCACIFIAUgB0gbIQcgA0EEaiEDIAFBAWsiAQ0ACwsgAiAHQQFqNgJoIAIgAkGIAmo2ApgBIAIgAkHoAGo2ApQBIAIgAkGMAmo2ApABIAJBuAFqIAJBkAFqIgEgAkEYaiIFIAJBQGsiAxBFIBYgASADIAUQRQsgAkGIAWogAkHYAWoiBSkDADcDACACQYABaiACQdABaiIDKQMANwMAIAJB+ABqIAJByAFqIgYpAwA3AwAgAkHwAGogAkHAAWoiCCkDADcDACACIAIpA7gBNwNoIAJBsAFqIBZBIGopAwA3AwAgAkGoAWogFkEYaikDADcDACACQaABaiAWQRBqKQMANwMAIAJBmAFqIBZBCGopAwA3AwAgAiAWKQMANwOQASACQbgBaiANIAJB6ABqEF0gAigCDCAERgRAIAJBDGpBkJ/AABCjAQsgAigCECILIARBKGxqIgEgAikDuAE3AwAgAUEIaiAIKQMANwMAIAFBEGogBikDADcDACABQRhqIAMpAwA3AwAgAUEgaiAFKQMANwMAIAIgBEEBaiIBNgIUIA0oAiAgAU0EQCABIQQMCwsgAkG4AWogDSACQZABahBdIAIoAgwgAUYEfyACQQxqQaCfwAAQowEgAigCEAUgCwsgAUEobGoiASACKQO4ATcDACABQSBqIAUpAwA3AwAgAUEYaiADKQMANwMAIAFBEGogBikDADcDACABQQhqIAgpAwA3AwAgAiAEQQJqIgQ2AhQMCgsgCSAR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QQE2AgwgAEGU0sAANgIIIABCBDcCECAAQQhqIAIQ0AEACx8AIABBCGpBoM/AACkCADcCACAAQZjPwAApAgA3AgALHwAgAEEIakGwz8AAKQIANwIAIABBqM/AACkCADcCAAsfACAAQQhqQdTQwAApAgA3AgAgAEHM0MAAKQIANwIACw4AIAEEQCAAIAEQtAELCxQAIAAoAgAgASAAKAIEKAIMEQIACxwAIAEoAgAgACgCACAAKAIEIAEoAgQoAgwRBAALEAAgASAAKAIAIAAoAgQQUwsTACAAQbzRwAA2AgQgACABNgIACw8AQZzYwABBKyAAEMABAAsZACABKAIAQdy3wABBBSABKAIEKAIMEQQACw0AQcjMwABBGxDnAQALCQAgACABEAMACw4AQePMwABBzwAQ5wEACwwAIAAgASkCADcDAAsNACABQeTVwABBGBBTCwkAIABBADYCAAtNAQF/IwBBMGsiASQAIAFBATYCDCABQcjVwAA2AgggAUIBNwIUIAEgAUEvaq1CgICAgLAEhDcDICABIAFBIGo2AhAgAUEIaiAAENABAAvhCwMHfwF+AW8CQCMAQTBrIgIkACACQQA2AhwgAkKAgICAEDcCFCACQey2wAA2AiQgAkKggICADjcCKCACIAJBFGo2AiAjAEFAaiIDJABBASEEAkAgAkEgaiIGIgAoAgBBlNHAAEEMIAAoAgQoAgwRBAANACAGKAIEIQUgBigCACADIAEoAggiACkCADcCACADIABBDGqtQoCAgICQAoQ3AxggAyAAQQhqrUKAgICAkAKENwMQIAMgA61CgICAgIADhDcDCCADQgM3AiwgA0EDNgIkIANBpNHAADYCICADIANBCGo2AiggBSADQSBqIgcQWw0AIAcgASgCACIFIAEoAgQoAgwiAREAACAFIQACQCADKQMgQu26rbbNhdT14wCFIAMpAyhC+IKZvZXuxsW5f4WEQgBSBH8gByAAIAERAAAgAykDIEK+zOGJqNLI+P4AhSADKQMoQo/lpLjelcCn5wCFhEIAUg0BIABBBGohAEEIBUEECyAFaigCACEBIAAoAgAhACAGKAIAQaDRwABBAiAGKAIEKAIMEQQADQEgBigCACAAIAEgBigCBCgCDBEEAA0BC0EAIQQLIANBQGskAAJAIARFBEAgAkEQaiACQRxqKAIAIgA2AgAgAiACKQIUIgk3AwggCaciBiAAa0EJTQRAIAJBCGogAEEKEJQBIAIoAgghBiACKAIQIQALIAIoAgwiAyAAaiIBQeC2wAApAAA3AAAgAUEIakHotsAALwAAOwAAIAIgAEEKaiIANgIQEAAhCgJ/IwBBIGsiBSQAAkBB/NvAACgCAEUEQEH828AAQX82AgACfwJAAkACQEGI3MAAKAIAIgFBhNzAACgCACIERgRAIAFBgNzAACgCACIERw0B0G9BgAEgASABQYABTRsiB/wPASIEQX9HDQIMBgsgASAETw0FQejbwAAoAgAgAUECdGooAgAhBEEADAMLIAEgBE8NBEHo28AAKAIAIQQMAQsCQEGM3MAAKAIAIghFBEBBjNzAACAENgIADAELIAEgCGogBEcNBAsgASAHaiIHQf////8BSw0DIAUgAQR/IAUgAUECdDYCHCAFQejbwAAoAgA2AhRBBAVBAAs2AhggBUEIakEEIAdBAnQgBUEUahCwASAFKAIIQQFGDQNB6NvAACAFKAIMIgQ2AgBBgNzAACAHNgIACyAEIAFBAnRqIAFBAWoiBDYCAEGE3MAAIAQ2AgBB/NvAACgCAEEBagshB0GI3MAAIAQ2AgBB/NvAACAHNgIAQYzcwAAoAgAhBCAFQSBqJAAgASAEagwCC0G0zcAAEOwBAAsACyIFIAomASACQSBqIAUlARABIAIoAiAhBCACKAIkIgEgBiAAa0sEQCACQQhqIAAgARCUASACKAIIIQYgAigCDCEDIAIoAhAhAAsgAQRAIAAgA2ogBCAB/AoAAAsgAiAAIAFqIgA2AhAgBiAAa0EBTQRAIAJBCGogAEECEJQBIAIoAgwhAyACKAIQIQALIAAgA2pBihQ7AAAgAiAAQQJqIgA2AhAgACACKAIIIgZJBEAgAyAGQQEgABCPASIDRQ0CCyADIAAQAiABBEAgBCABELQBCyAFQYQBTyIABEACQAJAAkAgAARAIAXQbyYBQfzbwAAoAgANAkH828AAQX82AgAgBUGM3MAAKAIAIgBJDQEgBSAAayIAQYTcwAAoAgBPDQFB6NvAACgCACAAQQJ0akGI3MAAKAIANgIAQYjcwAAgADYCAEH828AAQfzbwAAoAgBBAWo2AgALDAILAAtBxM3AABDsAQALCyACQTBqJAAMAgsjAEFAaiIAJAAgAEE3NgIMIABBlLfAADYCCCAAQYS3wAA2AhQgACACQQhqNgIQIABBAjYCHCAAQdTVwAA2AhggAEICNwIkIAAgAEEQaq1CgICAgMAEhDcDOCAAIABBCGqtQoCAgIDQBIQ3AzAgACAAQTBqNgIgIABBGGpBzLfAABDQAQALQQEgAEHQtsAAENsBAAsLC9pbCQBBgIDAAAuDHi9ob21lL2FsZXgvLmNhcmdvL3JlZ2lzdHJ5L3NyYy9pbmRleC5jcmF0ZXMuaW8tMTk0OWNmOGM2YjViNTU3Zi9pX292ZXJsYXktMS4xMC4wL3NyYy9jb3JlL292ZXJsYXkucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL3NwbGl0L3NwYWNlX2xheW91dC5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9vdmVybGF5LTEuMTAuMC9zcmMvc3BsaXQvZ3JpZF9sYXlvdXQucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL3NwbGl0L3NvbHZlcl9saXN0LnJzAC9ob21lL2FsZXgvLmNhcmdvL3JlZ2lzdHJ5L3NyYy9pbmRleC5jcmF0ZXMuaW8tMTk0OWNmOGM2YjViNTU3Zi9pX292ZXJsYXktMS4xMC4wL3NyYy9maWxsL3NvbHZlcl9saXN0LnJzAC9ob21lL2FsZXgvLmNhcmdvL3JlZ2lzdHJ5L3NyYy9pbmRleC5jcmF0ZXMuaW8tMTk0OWNmOGM2YjViNTU3Zi9pX292ZXJsYXktMS4xMC4wL3NyYy9iaW5kL3NjYW5fbGlzdC5ycwBsaWJyYXJ5L2NvcmUvc3JjL3NsaWNlL3NvcnQvc2hhcmVkL3NtYWxsc29ydC5ycwAvYnVpbGQvcnVzdGMtMS45MS4xLXNyYy9saWJyYXJ5L2NvcmUvc3JjL3NsaWNlL3NvcnQvc3RhYmxlL3F1aWNrc29ydC5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9rZXlfc29ydC0wLjIuMC9zcmMva2V5X3NvcnQucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL2JpbmQvc2VnbWVudC5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9vdmVybGF5LTEuMTAuMC9zcmMvc3BsaXQvc29sdmVyX2ZyYWdtZW50LnJzAHNyYy9wbGFjZW1lbnQucnMAc3JjL29mZnNldC5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9vdmVybGF5LTEuMTAuMC9zcmMvY29yZS9leHRyYWN0LnJzAC9ob21lL2FsZXgvLmNhcmdvL3JlZ2lzdHJ5L3NyYy9pbmRleC5jcmF0ZXMuaW8tMTk0OWNmOGM2YjViNTU3Zi93YXNtLWJpbmRnZW4tMC4yLjEwOC9zcmMvY29udmVydC9zbGljZXMucnMAL2J1aWxkL3J1c3RjLTEuOTEuMS1zcmMvbGlicmFyeS9jb3JlL3NyYy9pdGVyL3RyYWl0cy9pdGVyYXRvci5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9vdmVybGF5LTEuMTAuMC9zcmMvc3BsaXQvY3Jvc3Nfc29sdmVyLnJzAC9ob21lL2FsZXgvLmNhcmdvL3JlZ2lzdHJ5L3NyYy9pbmRleC5jcmF0ZXMuaW8tMTk0OWNmOGM2YjViNTU3Zi9pX292ZXJsYXktMS4xMC4wL3NyYy9zcGxpdC9zb2x2ZXIucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL2JpbmQvc29sdmVyLnJzAHNyYy9uZnAucnMAc3JjL2dlb20ucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL2NvcmUvbGluay5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9zaGFwZS0xLjYuMC9zcmMvaW50L3BhdGgucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL2NvcmUvZ3JhcGgucnMAL2J1aWxkL3J1c3RjLTEuOTEuMS1zcmMvbGlicmFyeS9hbGxvYy9zcmMvc3RyaW5nLnJzAGxpYnJhcnkvc3RkL3NyYy9wYW5pY2tpbmcucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL3dhc20tYmluZGdlbi0wLjIuMTA4L3NyYy9leHRlcm5yZWYucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfdHJlZS0wLjguMy9zcmMvc3RvcmUucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfc2hhcGUtMS42LjAvc3JjL2ludC9zaW1wbGUucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL3NlZ20vbWVyZ2UucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL3NwbGl0L3NlZ21lbnRfdHJlZS5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9vdmVybGF5LTEuMTAuMC9zcmMvc3BsaXQvc29sdmVyX3RyZWUucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL2ZpbGwvc29sdmVyX3RyZWUucnMAL2J1aWxkL3J1c3RjLTEuOTEuMS1zcmMvbGlicmFyeS9zdGQvc3JjL3N5bmMvcG9pc29uL29uY2UucnMAL2J1aWxkL3J1c3RjLTEuOTEuMS1zcmMvbGlicmFyeS9hbGxvYy9zcmMvc2xpY2UucnMAL2J1aWxkL3J1c3RjLTEuOTEuMS1zcmMvdmVuZG9yL2hhc2hicm93bi0wLjE1LjUvc3JjL3Jhdy9tb2QucnMAL2J1aWxkL3J1c3RjLTEuOTEuMS1zcmMvbGlicmFyeS9hbGxvYy9zcmMvcmF3X3ZlYy9tb2QucnMAL2J1aWxkL3J1c3RjLTEuOTEuMS1zcmMvbGlicmFyeS9hbGxvYy9zcmMvdmVjL21vZC5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9vdmVybGF5LTEuMTAuMC9zcmMvc2VnbS9idWlsZC5ycwAvYnVpbGQvcnVzdGMtMS45MS4xLXNyYy92ZW5kb3IvZGxtYWxsb2MtMC4yLjEwL3NyYy9kbG1hbGxvYy5ycwBsaWJyYXJ5L3N0ZC9zcmMvYWxsb2MucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2NvbnNvbGVfZXJyb3JfcGFuaWNfaG9vay0wLjEuNy9zcmMvbGliLnJzAHNyYy9nYS5ycwAABg0QAAoAAAAaAQAAGwAAAAYNEAAKAAAANwEAACAAAAAGDRAACgAAADgBAAAdAAAABg0QAAoAAABKAQAAHQAAAAYNEAAKAAAASwEAABsAAAAGDRAACgAAAEwBAAAcAAAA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AAAAFgAAAAAAEABkAAAAKwAAABcAAACkARAAaAAAAB4AAAAnAAAApAEQAGgAAAASAAAAGAAAAKQBEABoAAAAOwAAABcAAACkARAAaAAAAD4AAAAaAAAApAEQAGgAAABKAAAAEQAAAKQBEABoAAAATgAAABUAAABnChAAaAAAAGwAAAAXAAAAZwoQAGgAAABvAAAAGgAAAGcKEABoAAAAdQAAABEAAABnChAAaAAAAHkAAAAVAAAA7AsQAGIAAABEAAAAGgAAAOwLEABiAAAARgAAABYAAADsCxAAYgAAAD4AAAAaAAAA7AsQAGIAAAA3AAAAFgAAAOwLEABiAAAAOAAAABYAAADsCxAAYgAAADkAAAAWAAAA7AsQAGIAAABKAAAAFgAAAOwLEABiAAAATAAAABoAAADsCxAAYgAAACsAAAASAAAALwkQAGIAAAAsAAAACQAAAC8JEABiAAAAIwAAABEAAADQABAAaQAAAC0AAAA9AAAA0AAQAGkAAAA1AAAAGgAAANAAEABpAAAAGAAAABoAAADQABAAaQAAACcAAAAhAAAA0AAQAGkAAAAhAAAAFwAAADoBEABpAAAAFAAAACMAAABQBRAAagAAAA0BAAASAAAAUAUQAGoAAAARAQAAEgAAAJIJEABqAAAAFgEAAB0AAACSCRAAagAAABAAAAAiAAAAkgkQAGoAAAAqAAAAGQAAAJIJEABqAAAANgAAAA4AAACSCRAAagAAAEcAAAAOAAAAkgkQAGoAAAA/AAAAIwAAAJIJEABqAAAAQAAAACMAAACSCRAAagAAAEEAAAAWAAAAkgkQAGoAAAAyAAAAEgAAAJIJEABqAAAAVAAAACQAAACSCRAAagAAAGoAAAAjAAAAkgkQAGoAAACJAAAAGwAAAJIJEABqAAAAiQAAACkAAACSCRAAagAAAHIAAAAoAAAAkgkQAGoAAAB6AAAAHwAAAJIJEABqAAAAegAAAC4AAACSCRAAagAAAGsAAAAoAAAAkgkQAGoAAACNAAAAIwAAAJIJEABqAAAAqwAAABsAAACSCRAAagAAAKsAAAApAAAAkgkQAGoAAACWAAAAKAAAAJIJEABqAAAAnQAAAB8AAACSCRAAagAAAJ0AAAAuAAAAkgkQAGoAAACOAAAAKAAAAJIJEABqAAAAYQAAABcAAACSCRAAagAAAGEAAAAlAAAAkgkQAGoAAAC9AAAAJAAAAJIJEABqAAAA1QAAACQAAACSCRAAagAAAO4AAAAkAAAAZQAQAGoAAAALAAAAJwAAAGUAEABqAAAADAAAACYAAADQABAAaQAAABEAAAAgAAAAsgMQAG0AAADUAAAAGwAAALIDEABtAAAA2AAAABsAAACyAxAAbQAAANwAAAAbAAAAsgMQAG0AAADgAAAAGwAAALIDEABtAAAA6gAAAB8AAACyAxAAbQAAAOsAAAAfAAAAsgMQAG0AAADuAAAAHwAAALIDEABtAAAA8QAAAB8AAACyAxAAbQAAALsAAAAXAAAAsgMQAG0AAACpAAAAGAAAALsFEABkAAAA/wAAABYAAAC7BRAAZAAAABMBAAAuAAAAuwUQAGQAAAARAQAAGgAAALsFEABkAAAAVgEAABIAAAC7BRAAZAAAAGoBAAAxAAAAuwUQAGQAAABgAQAANQAAALsFEABkAAAALAEAABYAAAC7BRAAZAAAADABAAASAAAAuwUQAGQAAAAhAQAAHgAAALsFEABkAAAAOgEAACEAAAC7BRAAZAAAAE0BAAAsAAAAuwUQAGQAAABkAAAAGwAAALsFEABkAAAAgQAAABoAAAC7BRAAZAAAAIkAAAAbAAAAuwUQAGQAAAC9AAAAFgAAALsFEABkAAAAQAAAABcAAAC7BRAAZAAAAEEAAAAXAAAAuwUQAGQAAABEAAAAFwAAALsFEABkAAAARwAAABcAAAC7BRAAZAAAAE4AAAAbAAAAuwUQAGQAAABSAAAAGwAAALsFEABkAAAAVgAAABsAAAC7BRAAZAAAAFoAAAAbAAAAuwUQAGQAAABxAQAALgAAALsFEABkAAAAcgEAADgAAAC7BRAAZAAAAMkAAAAYAAAAuwUQAGQAAADOAAAAFgAAAP0GEABdAAAAEwAAABoAAADPCBAAXwAAAOEAAAAkAAAAzwgQAF8AAADiAAAAKAAAAM8IEABfAAAAHgEAABoAAADPCBAAXwAAAB8BAAAVAAAAzwgQAF8AAAAiAQAAFQAAAM8IEABfAAAAIwEAABkAAADPCBAAXwAAAPAAAAAZAAAAzwgQAF8AAAD1AAAAFgAAAM8IEABfAAAA9wAAABYAAADPCBAAXwAAAAkBAAAdAAAAzwgQAF8AAAATAQAAHQAAAM8IEABfAAAA8QAAAB0AAADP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");

// src/util/wasm.ts
var wasmReady = null;
var initPromise = null;
async function initNestWasm() {
  if (wasmReady) return wasmReady;
  if (!initPromise) {
    initPromise = WebAssembly.compile(svgnest_wasm_bg_default).then(async (wasmModule2) => {
      await __wbg_init({ module_or_path: wasmModule2 });
      init_panic_hook();
      wasmReady = { wasmModule: wasmModule2, WasmEngine, WasmGa, clean_polygon_wasm, offset_polygon_wasm };
      return wasmReady;
    });
  }
  return initPromise;
}
function getNestWasm() {
  if (!wasmReady) {
    throw new Error("WASM engine not initialized. Call initClipper() first.");
  }
  return wasmReady;
}

// worker-stub:./util/worker.js?worker
var WorkerStub = class {
  constructor() {
    const workerUrl = new URL("./worker.js", import.meta.url);
    return new Worker(workerUrl, { type: "classic" });
  }
};

// web-worker-stub:web-worker
var web_worker_default = typeof Worker !== "undefined" ? Worker : function() {
  throw new Error("Workers not supported");
};

// src/svgnest.ts
function shiftPoints(pts, ox, oy) {
  const shifted = new Array(pts.length);
  for (let i = 0; i < pts.length; i++) {
    shifted[i] = { X: pts[i].X - ox, Y: pts[i].Y - oy };
  }
  return shifted;
}
function makeCanonPolygon(poly, includeHoles) {
  const ox = poly[0].X;
  const oy = poly[0].Y;
  const canon = shiftPoints(poly, ox, oy);
  if (includeHoles && poly.children && poly.children.length > 0) {
    canon.children = poly.children.map((c) => shiftPoints(c, ox, oy));
  }
  return canon;
}
function encodePoints(pts) {
  return pts.map((p) => `${Math.round(p.X * 1e4)},${Math.round(p.Y * 1e4)}`).join(";");
}
function shapeSignature(canon) {
  const rings = canon.children && canon.children.length > 0 ? [canon, ...canon.children] : [canon];
  return rings.map(encodePoints).join(";H;");
}
var WorkerCtor = typeof Worker !== "undefined" ? Worker : web_worker_default;
var SvgNest = class {
  svg = null;
  parts = null;
  tree = null;
  bin = null;
  binPolygon = null;
  binBounds = null;
  configData = {
    clipperScale: 1e6,
    // Reduced from 10^7 to 10^6 to avoid BigInt overhead
    curveTolerance: 0.3,
    spacing: 0,
    rotations: 4,
    populationSize: 10,
    mutationRate: 10,
    useHoles: false,
    exploreConcave: false,
    workerUrl: null,
    useWasm: false,
    wasmUrl: null,
    wasmWorkerUrl: null
  };
  working = false;
  running = false;
  GA = null;
  best = null;
  workerTimer = null;
  progress = 0;
  workers = [];
  workerQueue = {};
  activeTasks = 0;
  taskIdCounter = 0;
  pendingTasks = [];
  pendingHead = 0;
  onProgress = null;
  canonShapes = [];
  canonicalMeta = { shapeIds: [], origins: [], hasHoles: [] };
  nfpSeen = /* @__PURE__ */ new Set();
  nfpChunks = [];
  nfpEntryCount = 0;
  syncedWorkers = /* @__PURE__ */ new WeakMap();
  workersInitPromise = Promise.resolve();
  parseSvg(svgstring) {
    this.stop();
    this.bin = null;
    this.binPolygon = null;
    this.tree = null;
    this.svg = parser_default.load(svgstring);
    this.svg = parser_default.cleanInput();
    this.tree = this.getParts(Array.from(this.svg.childNodes));
    return this.svg;
  }
  setBin(element) {
    if (!this.svg) {
      return;
    }
    this.bin = element;
  }
  config(c) {
    if (!c) {
      return this.configData;
    }
    if (c.curveTolerance !== void 0 && !geometry_default.almostEqual(c.curveTolerance, 0)) {
      this.configData.curveTolerance = c.curveTolerance;
    }
    if (c.rotations !== void 0 && c.rotations > 0) {
      this.configData.rotations = c.rotations;
    }
    if (c.populationSize !== void 0 && c.populationSize > 2) {
      this.configData.populationSize = c.populationSize;
    }
    if (c.mutationRate !== void 0 && c.mutationRate > 0) {
      this.configData.mutationRate = c.mutationRate;
    }
    if (c.useHoles !== void 0) {
      this.configData.useHoles = !!c.useHoles;
    }
    if (c.exploreConcave !== void 0) {
      this.configData.exploreConcave = !!c.exploreConcave;
    }
    for (const k of ["spacing", "clipperScale", "workerUrl", "useWasm", "wasmUrl", "wasmWorkerUrl"]) {
      if (c[k] !== void 0) {
        this.configData[k] = c[k];
      }
    }
    parser_default.config({ tolerance: this.effectiveCurveTolerance() });
    this.best = null;
    this.binPolygon = null;
    if (this.GA) {
      this.GA.free();
      this.GA = null;
    }
    return this.configData;
  }
  start(progressCallback, displayCallback) {
    if (!this.svg || !this.bin) {
      return false;
    }
    this.parts = Array.from(this.svg.childNodes);
    const binindex = this.parts.indexOf(this.bin);
    if (binindex >= 0) {
      this.parts.splice(binindex, 1);
    }
    this.tree = this.getParts(this.parts.slice(0));
    this.offsetTree(this.tree, 0.5 * this.configData.spacing, this.polygonOffset.bind(this));
    const binPoly = parser_default.polygonify(this.bin);
    const cleanedBin = this.cleanPolygon(binPoly, false);
    if (!cleanedBin || cleanedBin.length < 3) {
      return false;
    }
    this.binPolygon = cleanedBin;
    this.binBounds = geometry_default.getPolygonBounds(this.binPolygon);
    if (this.configData.spacing > 0) {
      const offsetBin = this.polygonOffset(this.binPolygon, -0.5 * this.configData.spacing);
      if (offsetBin.length === 1) {
        this.binPolygon = offsetBin.pop();
      }
    }
    this.binPolygon.id = -1;
    const normBounds = geometry_default.getPolygonBounds(this.binPolygon);
    for (let i = 0; i < this.binPolygon.length; i++) {
      this.binPolygon[i].X -= normBounds.x;
      this.binPolygon[i].Y -= normBounds.y;
    }
    this.binPolygon.width = normBounds.width;
    this.binPolygon.height = normBounds.height;
    if (geometry_default.polygonArea(this.binPolygon) > 0) {
      this.binPolygon.reverse();
    }
    this.normalizeTree(this.tree);
    this.nfpSeen.clear();
    this.nfpChunks = [];
    this.nfpEntryCount = 0;
    this.buildCanonicalShapes(this.tree, this.configData.useHoles);
    this.initWorkers();
    const problem = this.packProblem(this.tree, this.binPolygon, this.configData);
    this.workersInitPromise = Promise.all(
      this.workers.map((w) => this.sendToWorker(w, "initProblem", problem))
    ).then(() => {
    });
    this.working = false;
    this.running = true;
    const scheduleNext = () => {
      if (!this.running) return;
      this.workerTimer = setTimeout(() => {
        if (!this.running) return;
        if (!this.working && this.tree && this.binPolygon) {
          this.working = true;
          this.launchWorkers(this.tree, this.binPolygon, this.configData, progressCallback, displayCallback, scheduleNext);
        }
      }, 0);
    };
    scheduleNext();
    return true;
  }
  buildCanonicalShapes(tree, useHoles) {
    const sigToId = /* @__PURE__ */ new Map();
    const canonShapes = [];
    const shapeIds = [];
    const origins = [];
    const hasHoles = [];
    for (let i = 0; i < tree.length; i++) {
      const p = tree[i];
      const pid = p.id;
      origins[pid] = { X: p[0].X, Y: p[0].Y };
      const canon = makeCanonPolygon(p, useHoles);
      const sig = shapeSignature(canon);
      let sId = sigToId.get(sig);
      if (sId === void 0) {
        sId = canonShapes.length;
        sigToId.set(sig, sId);
        canon.id = sId;
        canonShapes.push(canon);
        hasHoles[sId] = !!(canon.children && canon.children.length > 0);
      }
      shapeIds[pid] = sId;
    }
    this.canonShapes = canonShapes;
    this.canonicalMeta = { shapeIds, origins, hasHoles };
  }
  initWorkers() {
    this.workers.forEach((w) => w.terminate());
    this.workers = [];
    const hw = typeof navigator !== "undefined" && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 4;
    const concurrency = Math.max(1, Math.min(hw, Math.max(4, Math.min(this.configData.populationSize, 12))));
    for (let i = 0; i < concurrency; i++) {
      let worker;
      if (this.configData.workerUrl) {
        worker = new WorkerCtor(this.configData.workerUrl, { type: "module" });
      } else {
        worker = new WorkerStub();
      }
      worker.onmessage = this.handleWorkerMessage.bind(this, worker);
      worker.busy = false;
      this.workers.push(worker);
    }
  }
  handleWorkerMessage(worker, e) {
    worker.busy = false;
    this.activeTasks--;
    const { id, result, error } = e.data;
    const taskCallback = this.workerQueue[id];
    if (taskCallback) {
      delete this.workerQueue[id];
      taskCallback(error, result);
    }
    this.processQueue();
  }
  runTask(type, data, cb, transfer) {
    const worker = this.workers.find((w) => !w.busy);
    const id = String(++this.taskIdCounter);
    this.workerQueue[id] = cb;
    if (worker) {
      worker.busy = true;
      this.activeTasks++;
      if (transfer) worker.postMessage({ type, data, id }, transfer);
      else worker.postMessage({ type, data, id });
    } else {
      this.pendingTasks.push({ type, data, id, transfer });
    }
  }
  processQueue() {
    while (this.pendingHead < this.pendingTasks.length) {
      const worker = this.workers.find((w) => !w.busy);
      if (!worker) return;
      const { type, data, id, transfer } = this.pendingTasks[this.pendingHead++];
      worker.busy = true;
      this.activeTasks++;
      if (transfer) worker.postMessage({ type, data, id }, transfer);
      else worker.postMessage({ type, data, id });
    }
    if (this.pendingHead > 0 && this.pendingHead === this.pendingTasks.length) {
      this.pendingTasks = [];
      this.pendingHead = 0;
    }
  }
  sendToWorker(worker, type, data, transfer) {
    return new Promise((resolve, reject) => {
      const id = String(++this.taskIdCounter);
      this.workerQueue[id] = (err, res) => {
        if (err) reject(err);
        else resolve(res);
      };
      worker.busy = true;
      this.activeTasks++;
      if (transfer) worker.postMessage({ type, data, id }, transfer);
      else worker.postMessage({ type, data, id });
    });
  }
  packProblem(tree, binPolygon, config) {
    const binCoords = new Float64Array(binPolygon.length * 2);
    for (let i = 0; i < binPolygon.length; i++) {
      binCoords[i * 2] = binPolygon[i].X;
      binCoords[i * 2 + 1] = binPolygon[i].Y;
    }
    const canonMetaArr = [this.canonShapes.length];
    const canonCoordsArr = [];
    for (let i = 0; i < this.canonShapes.length; i++) {
      const cs = this.canonShapes[i];
      const holes = config.useHoles && cs.children ? cs.children : [];
      canonMetaArr.push(cs.length, holes.length);
      for (let v = 0; v < cs.length; v++) {
        canonCoordsArr.push(cs[v].X, cs[v].Y);
      }
      for (let h = 0; h < holes.length; h++) {
        const hole = holes[h];
        canonMetaArr.push(hole.length);
        for (let v = 0; v < hole.length; v++) {
          canonCoordsArr.push(hole[v].X, hole[v].Y);
        }
      }
    }
    const partShapeIds = new Int32Array(tree.length);
    const originsFlat = new Float64Array(tree.length * 2);
    for (let i = 0; i < tree.length; i++) {
      const id = tree[i].id;
      partShapeIds[id] = this.canonicalMeta.shapeIds[id];
      const orig = this.canonicalMeta.origins[id];
      originsFlat[id * 2] = orig.X;
      originsFlat[id * 2 + 1] = orig.Y;
    }
    return {
      wasmModule: getNestWasm().wasmModule,
      binCoords,
      canonMeta: new Int32Array(canonMetaArr),
      canonCoords: new Float64Array(canonCoordsArr),
      partShapeIds,
      originsFlat,
      numRot: Math.max(config.rotations || 1, 1),
      useHoles: !!config.useHoles,
      exploreConcave: !!config.exploreConcave
    };
  }
  concatChunks(chunks) {
    let totalEntries = 0;
    let totalInts = 1;
    for (let i = 0; i < chunks.length; i++) {
      totalEntries += chunks[i][0];
      totalInts += chunks[i].length - 1;
    }
    const merged = new Int32Array(totalInts);
    merged[0] = totalEntries;
    let off = 1;
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      if (c.length > 1) {
        merged.set(c.subarray(1), off);
        off += c.length - 1;
      }
    }
    return merged;
  }
  syncWorkerCaches(maxWorkers) {
    const targetLen = this.nfpChunks.length;
    const count = maxWorkers !== void 0 ? Math.min(maxWorkers, this.workers.length) : this.workers.length;
    const subset = this.workers.slice(0, count);
    const promises = [];
    const packedByStart = /* @__PURE__ */ new Map();
    for (let i = 0; i < subset.length; i++) {
      const w = subset[i];
      const synced = this.syncedWorkers.get(w) ?? 0;
      if (synced < targetLen) {
        let packed = packedByStart.get(synced);
        if (!packed) {
          packed = this.concatChunks(this.nfpChunks.slice(synced));
          packedByStart.set(synced, packed);
        }
        this.syncedWorkers.set(w, targetLen);
        promises.push(this.sendToWorker(w, "syncNfp", { packed }));
      }
    }
    return promises.length > 0 ? Promise.all(promises).then(() => subset) : Promise.resolve(subset);
  }
  resetWorkerCaches() {
    this.nfpSeen.clear();
    this.nfpChunks = [];
    this.nfpEntryCount = 0;
    const promises = [];
    for (let i = 0; i < this.workers.length; i++) {
      const w = this.workers[i];
      this.syncedWorkers.set(w, 0);
      promises.push(this.sendToWorker(w, "resetCache", {}));
    }
    return promises.length > 0 ? Promise.all(promises).then(() => {
    }) : Promise.resolve();
  }
  runNfpBatched(tasks) {
    const taskCount = tasks.length / 4;
    if (taskCount === 0) return Promise.resolve();
    const numChunks = Math.min(taskCount, Math.max(1, this.workers.length * 4));
    const chunkTasks = Math.ceil(taskCount / numChunks);
    const chunks = [];
    for (let i = 0; i < taskCount; i += chunkTasks) {
      const end = Math.min(taskCount, i + chunkTasks);
      chunks.push(Int32Array.from(tasks.slice(i * 4, end * 4)));
    }
    return new Promise((resolve, reject) => {
      let completedChunks = 0;
      let completedPairs = 0;
      let hasError = false;
      for (let c = 0; c < chunks.length; c++) {
        const chunk = chunks[c];
        const chunkLen = chunk.length / 4;
        this.runTask("nfpBatch", { tasks: chunk }, (err, res) => {
          if (hasError) return;
          if (err) {
            hasError = true;
            reject(err);
            return;
          }
          if (res && res.length > 1 && res[0] > 0) {
            this.nfpChunks.push(res);
            this.nfpEntryCount += res[0];
          }
          completedPairs += chunkLen;
          completedChunks++;
          if (this.onProgress) {
            this.progress = completedPairs / taskCount;
            this.onProgress(this.progress);
          }
          if (completedChunks === chunks.length) {
            resolve();
          }
        }, [chunk.buffer]);
      }
    });
  }
  unpackPlacement(buf, binArea) {
    const fitness = buf[0];
    const unplacedCount = buf[1];
    const numBins = buf[2];
    let off = 3;
    const placements = new Array(numBins);
    for (let b = 0; b < numBins; b++) {
      const len = buf[off++];
      const bin = new Array(len);
      for (let i = 0; i < len; i++) {
        bin[i] = {
          id: buf[off++],
          x: buf[off++],
          y: buf[off++],
          rotation: buf[off++]
        };
      }
      placements[b] = bin;
    }
    return { placements, fitness, paths: new Array(unplacedCount), area: binArea };
  }
  createGa(tree, binPolygon, config) {
    const numRot = Math.max(config.rotations || 1, 1);
    const adam = tree.slice(0);
    adam.sort((a, b) => Math.abs(geometry_default.polygonArea(b)) - Math.abs(geometry_default.polygonArea(a)));
    const adamOrder = Int32Array.from(adam, (p) => p.id);
    const partRotWH = new Float64Array(tree.length * numRot * 2);
    for (let i = 0; i < tree.length; i++) {
      const p = tree[i];
      const base = p.id * numRot * 2;
      for (let r = 0; r < numRot; r++) {
        const rad = r * (2 * Math.PI / numRot);
        const sin = Math.sin(rad);
        const cos = Math.cos(rad);
        let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
        for (let v = 0; v < p.length; v++) {
          const rx = p[v].X * cos - p[v].Y * sin;
          const ry = p[v].X * sin + p[v].Y * cos;
          if (rx < xmin) xmin = rx;
          if (rx > xmax) xmax = rx;
          if (ry < ymin) ymin = ry;
          if (ry > ymax) ymax = ry;
        }
        partRotWH[base + r * 2] = xmax - xmin;
        partRotWH[base + r * 2 + 1] = ymax - ymin;
      }
    }
    const binBounds = geometry_default.getPolygonBounds(binPolygon);
    const seedLo = Math.random() * 4294967296 >>> 0;
    const seedHi = Math.random() * 4294967296 >>> 0;
    return new (getNestWasm()).WasmGa(
      binBounds ? binBounds.width : 0,
      binBounds ? binBounds.height : 0,
      partRotWH,
      adamOrder,
      config.populationSize,
      config.mutationRate,
      numRot,
      seedLo,
      seedHi
    );
  }
  launchWorkers(tree, binPolygon, config, progressCallback, displayCallback, onDone) {
    this.onProgress = progressCallback;
    if (this.GA === null) {
      this.GA = this.createGa(tree, binPolygon, config);
    }
    const packedBatch = this.GA.next_batch(this.best === null);
    const batchCount = packedBatch[0];
    const nParts = packedBatch[1];
    const batch = new Array(batchCount);
    const stride = 1 + nParts * 2;
    for (let b = 0; b < batchCount; b++) {
      const base = 2 + b * stride;
      batch[b] = {
        popIdx: packedBatch[base],
        order: packedBatch.slice(base + 1, base + 1 + nParts),
        rotIndices: packedBatch.slice(base + 1 + nParts, base + stride)
      };
    }
    const useHoles = config.useHoles;
    const numRot = Math.max(config.rotations || 1, 1);
    this.workersInitPromise.then(() => {
      return this.nfpEntryCount > 25e4 ? this.resetWorkerCaches() : void 0;
    }).then(() => {
      const tasks = [];
      const enqueue = (inside, cA, cB, rotIdx) => {
        const keyStr = `${inside}|${cA}|${cB}|${rotIdx}`;
        if (this.nfpSeen.has(keyStr)) return;
        this.nfpSeen.add(keyStr);
        tasks.push(inside, cA, cB, rotIdx);
      };
      const { shapeIds, hasHoles } = this.canonicalMeta;
      for (let b = 0; b < batch.length; b++) {
        const { order, rotIndices } = batch[b];
        for (let i = 0; i < order.length; i++) {
          const sB = shapeIds[order[i]];
          const rB = rotIndices[i];
          enqueue(1, -1, sB, rB);
          for (let j = 0; j < i; j++) {
            const sA = shapeIds[order[j]];
            const rA = rotIndices[j];
            const canFlip = !useHoles || !hasHoles[sA] && !hasHoles[sB];
            const relRot = ((rB - rA) % numRot + numRot) % numRot;
            const revRot = ((rA - rB) % numRot + numRot) % numRot;
            const flipped = canFlip && (sB < sA || sA === sB && revRot < relRot);
            enqueue(0, flipped ? sB : sA, flipped ? sA : sB, flipped ? revRot : relRot);
          }
        }
      }
      return this.runNfpBatched(tasks);
    }).then(() => {
      return this.syncWorkerCaches(batch.length);
    }).then((syncedSubset) => {
      if (!this.running || !syncedSubset || syncedSubset.length === 0) {
        this.working = false;
        return;
      }
      const binArea = Math.abs(geometry_default.polygonArea(binPolygon));
      return new Promise((resolve, reject) => {
        let completed = 0;
        let hasError = false;
        for (let b = 0; b < batch.length; b++) {
          const { popIdx, order, rotIndices } = batch[b];
          const payload = { order, rotIndices };
          const targetWorker = syncedSubset[b % syncedSubset.length];
          const onPlace = (err, raw) => {
            if (hasError) return;
            if (err) {
              hasError = true;
              reject(err);
              return;
            }
            if (this.running && raw) {
              const bestresult = this.unpackPlacement(raw, binArea);
              if (this.GA) this.GA.set_fitness(popIdx, bestresult.fitness);
              if (!this.best || bestresult.fitness < this.best.fitness) {
                this.best = bestresult;
                let placedArea = 0;
                let totalArea = 0;
                let numPlacedParts = 0;
                for (let i = 0; i < this.best.placements.length; i++) {
                  totalArea += binArea;
                  for (let j = 0; j < this.best.placements[i].length; j++) {
                    if (this.tree) {
                      placedArea += Math.abs(geometry_default.polygonArea(this.tree[this.best.placements[i][j].id]));
                      numPlacedParts++;
                    }
                  }
                }
                displayCallback(this.applyPlacement(this.best.placements), placedArea / totalArea, numPlacedParts, nParts);
              } else {
                displayCallback();
              }
            }
            completed++;
            if (completed === batch.length) {
              resolve();
            }
          };
          const transfer = [order.buffer, rotIndices.buffer];
          if (batch.length <= syncedSubset.length) {
            this.sendToWorker(targetWorker, "place", payload, transfer).then(
              (res) => onPlace(null, res),
              (err) => onPlace(err, null)
            );
          } else {
            this.runTask("place", payload, onPlace, transfer);
          }
        }
      });
    }).then(() => {
      this.working = false;
      if (this.running && onDone) onDone();
    }).catch((err) => {
      console.error(err);
      this.working = false;
      if (this.running && onDone) onDone();
    });
  }
  normalizeTree(polys) {
    for (let i = 0; i < polys.length; i++) {
      const poly = polys[i];
      if (poly.length > 1) {
        const start = poly[0];
        const end = poly[poly.length - 1];
        if (start === end || geometry_default.almostEqual(start.X, end.X) && geometry_default.almostEqual(start.Y, end.Y)) {
          poly.pop();
        }
      }
      if (geometry_default.polygonArea(poly) > 0) {
        poly.reverse();
      }
      if (poly.children && poly.children.length > 0) {
        this.normalizeTree(poly.children);
      }
    }
  }
  offsetTree(t, offset, offsetFunction) {
    for (let i = 0; i < t.length; i++) {
      const offsetpaths = offsetFunction(t[i], offset);
      if (offsetpaths.length === 1) {
        Array.prototype.splice.apply(t[i], [0, t[i].length].concat(offsetpaths[0]));
      }
      if (t[i].children && t[i].children.length > 0) {
        this.offsetTree(t[i].children, -offset, offsetFunction);
      }
    }
  }
  getParts(nodes) {
    const polygons = [];
    const minArea = this.effectiveCurveTolerance() * this.effectiveCurveTolerance();
    for (let i = 0; i < nodes.length; i++) {
      let poly = parser_default.polygonify(nodes[i]);
      poly = this.cleanPolygon(poly, true, 0);
      if (poly && poly.length > 2 && Math.abs(geometry_default.polygonArea(poly)) > minArea) {
        poly.source = i;
        polygons.push(poly);
      }
    }
    toTree(polygons);
    this.simplifyTree(polygons, true);
    function toTree(list, idstart) {
      const parents = [];
      let id = idstart || 0;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        let ischild = false;
        for (let j = 0; j < list.length; j++) {
          if (j === i) {
            continue;
          }
          if (geometry_default.pointInPolygon(p[0], list[j]) === true) {
            if (!list[j].children) {
              list[j].children = [];
            }
            list[j].children.push(p);
            p.parent = list[j];
            ischild = true;
            break;
          }
        }
        if (!ischild) {
          parents.push(p);
        }
      }
      for (let i = 0; i < list.length; i++) {
        if (parents.indexOf(list[i]) < 0) {
          list.splice(i, 1);
          i--;
        }
      }
      for (let i = 0; i < parents.length; i++) {
        parents[i].id = id;
        id++;
      }
      for (let i = 0; i < parents.length; i++) {
        if (parents[i].children) {
          id = toTree(parents[i].children, id);
        }
      }
      return id;
    }
    return polygons;
  }
  flattenPolygon(polygon) {
    const out = new Float64Array(polygon.length * 2);
    for (let i = 0; i < polygon.length; i++) {
      out[i * 2] = polygon[i].X;
      out[i * 2 + 1] = polygon[i].Y;
    }
    return out;
  }
  unflattenPolygon(flat, start = 0, vLen = (flat.length - start) / 2) {
    const poly = new Array(vLen);
    for (let i = 0; i < vLen; i++) {
      poly[i] = { X: flat[start + i * 2], Y: flat[start + i * 2 + 1] };
    }
    return poly;
  }
  polygonOffset(polygon, offset) {
    if (!offset || offset === 0 || geometry_default.almostEqual(offset, 0)) {
      return [polygon];
    }
    const raw = getNestWasm().offset_polygon_wasm(
      this.flattenPolygon(polygon),
      offset,
      this.configData.curveTolerance
    );
    const count = raw[0];
    const result = new Array(count);
    let off = 1;
    for (let i = 0; i < count; i++) {
      const len = raw[off++];
      result[i] = this.unflattenPolygon(raw, off, len);
      off += len * 2;
    }
    return result;
  }
  effectiveCurveTolerance() {
    return this.configData.spacing > 0 ? Math.min(this.configData.curveTolerance, this.configData.spacing * 0.2) : this.configData.curveTolerance;
  }
  simplifyTree(list, outward) {
    const tol = this.effectiveCurveTolerance();
    for (let i = 0; i < list.length; i++) {
      const simplified = this.cleanPolygon(list[i], outward, tol);
      if (simplified && simplified.length >= 3) {
        list[i].splice(0, list[i].length, ...simplified);
      }
      if (list[i].children && list[i].children.length > 0) {
        this.simplifyTree(list[i].children, !outward);
      }
    }
  }
  cleanPolygon(polygon, outward = true, tolerance) {
    const tol = tolerance ?? this.effectiveCurveTolerance();
    const flat = getNestWasm().clean_polygon_wasm(
      this.flattenPolygon(polygon),
      tol,
      outward
    );
    return flat.length >= 6 ? this.unflattenPolygon(flat) : null;
  }
  applyPlacement(placement) {
    const clone = [];
    if (!this.parts || !this.svg || !this.binPolygon || !this.bin || !this.binBounds) return [];
    for (let i = 0; i < this.parts.length; i++) {
      clone.push(this.parts[i].cloneNode(false));
    }
    const svglist = [];
    for (let i = 0; i < placement.length; i++) {
      const newsvg = this.svg.cloneNode(false);
      newsvg.setAttribute("viewBox", "0 0 " + this.binBounds.width + " " + this.binBounds.height);
      newsvg.setAttribute("width", this.binBounds.width + "px");
      newsvg.setAttribute("height", this.binBounds.height + "px");
      const binclone = this.bin.cloneNode(false);
      binclone.setAttribute("class", "bin");
      binclone.setAttribute("transform", "translate(" + -this.binBounds.x + " " + -this.binBounds.y + ")");
      newsvg.appendChild(binclone);
      for (let j = 0; j < placement[i].length; j++) {
        const p = placement[i][j];
        if (!this.tree) continue;
        const part = this.tree[p.id];
        const partgroup = document.createElementNS(this.svg.namespaceURI, "g");
        partgroup.setAttribute("transform", "translate(" + p.x + " " + p.y + ") rotate(" + p.rotation + ")");
        partgroup.appendChild(clone[part.source]);
        if (part.children && part.children.length > 0) {
          const flattened = this.flattenTree(part.children, true);
          for (let k = 0; k < flattened.length; k++) {
            const c = clone[flattened[k].source];
            if (flattened[k].hole && (!c.getAttribute("class") || c.getAttribute("class").indexOf("hole") < 0)) {
              c.setAttribute("class", (c.getAttribute("class") || "") + " hole");
            }
            partgroup.appendChild(c);
          }
        }
        newsvg.appendChild(partgroup);
      }
      svglist.push(newsvg);
    }
    return svglist;
  }
  flattenTree(t, hole) {
    let flat = [];
    for (let i = 0; i < t.length; i++) {
      flat.push(t[i]);
      t[i].hole = hole;
      const children = t[i].children;
      if (children && children.length > 0) {
        flat = flat.concat(this.flattenTree(children, !hole));
      }
    }
    return flat;
  }
  stop() {
    this.running = false;
    this.working = false;
    if (this.workerTimer) {
      clearTimeout(this.workerTimer);
      this.workerTimer = null;
    }
    this.pendingTasks = [];
    this.pendingHead = 0;
    this.workerQueue = {};
    this.activeTasks = 0;
    this.workers.forEach((w) => w.terminate());
    this.workers = [];
    if (this.GA) {
      this.GA.free();
      this.GA = null;
    }
  }
};
var svgnest_default = SvgNest;

// src/index.ts
var index_default = svgnest_default;
export {
  svgnest_default as SvgNest,
  index_default as default,
  initNestWasm as initClipper
};
//# sourceMappingURL=svgnest.mjs.map
