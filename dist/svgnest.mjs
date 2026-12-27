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
        let num = Math.ceil(2 * Math.PI / Math.acos(1 - this.conf.tolerance / radius));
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
        let numEllipse = Math.ceil(2 * Math.PI / Math.acos(1 - this.conf.tolerance / maxradius));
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
function clean_polygon_wasm(coords, tolerance) {
  const ptr0 = passArrayF64ToWasm0(coords, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.clean_polygon_wasm(ptr0, len0, tolerance);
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
var svgnest_wasm_bg_default = __toBinary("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AAAgBEE4akIANwIAIARBQGtCADcCACAEQcgAakIANwIAIARB0ABqQQA6AAAgBEHUAGpCADcCACAEQdwAakIANwIAIARB5ABqQgA3AgAgBEHsAGpBADoAACAEQYgBakEAOgAAIARBgAFqQgA3AgAgBEH4AGpCADcCACAEQfAAakIANwIAIARBpAFqQQA6AAAgBEGcAWpCADcCACAEQZQBakIANwIAIARBjAFqQgA3AgAgBEGoAWpCADcCACAEQbABakIANwIAIARBuAFqQgA3AgAgBEHAAWpBADoAACAEQcQBakIANwIAIARBzAFqQgA3AgAgBEHUAWpCADcCACAEQdwBakEAOgAAIARB4AFqIQQgCEEIayIIDQALCyAJRQ0JA0AgBEIANwIAIARBGGpBADoAACAEQRBqQgA3AgAgBEEIakIANwIAIARBHGohBCAJQQFrIgkNAAsMCQsgBiEEIAcNCAtBACEHDAgLIAEoAghFBEAgASgCACIERQ0OQQQhBiABKAIEIARBGGwQsQEMDwsgBUHUAGogASADEAYgBSgCXCIBRQRAIAUoAlQiAUUNDSAFKAJYIAFBGGwQsQEMDQsgBUEwaiAFKAJYIgsgASAFEAUgBSgCNCEBAkAgBSgCOCIKRQRAQQQhBgwBCyAKQQFHBEAgCkF+cSENA0AgByABIARqIgYtAAAiCEEARyAIQQVxRSAIQQpxRXJxaiAGQQFqLQAAIgZBAEcgBkEFcUUgBkEKcUVycWohByANIARBAmoiBEcNAAsLIApBAXEEQCAHIAEgBGotAAAiBkEARyAGQQVxRSAGQQpxRXJxaiEHCyAHQRxsIQQgB0GkkskkSw0QAkAgBEUEQEEEIQZBACENDAELQQQhCSAHIQ0gBEEEENYBIgZFDRELIAdBAk8EQCAHQQFrIghBB3EhCSAGIQQgB0ECa0EHTwRAIAhBeHEhCANAIARCADcCACAEQRhqQQA6AAAgBEEQakIANwIAIARBCGpCADcCACAEQRxqQgA3AgAgBEEkakIANwIAIARBLGpCADcCACAEQTRqQQA6AAAgBEE4akIANwIAIARBQGtCADcCACAEQcgAakIANwIAIARB0ABqQQA6AAAgBEHUAGpCADcCACAEQdwAakIANwIAIARB5ABqQgA3AgAgBEHsAGpBADoAACAEQYgBakEAOgAAIARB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IApODQEMAgsgB0EQaigCACAMQQRqKAIASA0BC0EAIQogDUEYawwBC0EBIQogAgtqIgggCykCADcCACAIQQhqIAdBFGooAgA2AgAgCSAKaiIJQQxsAn8CQAJAIAdBGGoiCygCACIIIAwoAgAiCkcEQCAIIApODQEMAgsgB0EcaigCACAMQQRqKAIASA0BC0EAIQogDUEkawwBC0EBIQogAgtqIgggCykCADcCACAIQQhqIAdBIGooAgA2AgAgCSAKaiIJQQxsAn8CQAJAIAdBJGoiCygCACIIIAwoAgAiCkcEQCAIIApODQEMAgsgB0EoaigCACAMQQRqKAIASA0BC0EAIQogDUEwayINDAELIA1BMGshDUEBIQogAgtqIgggCykCADcCACAIQQhqIAdBLGooAgA2AgAgCSAKaiELIAdBMGoiByAUSQ0ACwsgACAOQQxsaiIIIAdLBEADQAJ/AkACQCAHKAIAIgogDCgCACIJRwRAIAkgCkwNAQwCCyAHQQRqKAIAIAxBBGooAgBIDQELQQAhCSANQQxrIg0MAQsgDUEMayENQQEhCSACCyALQQxsaiIKIAcpAgA3AgAgCkEIaiAHQQhqKAIANgIAIAkgC2ohCyAHQQxqIgcgCEkNAAsLIAEgDkcEQCANQQxrIg0gC0EMbGoiCCAHKQIANwIAIAhBCGogB0EIaigCADYCACAHQQxqIQcgASEODAELCyALQQxsIgoEQCAAIAIgCvwKAAALIAEgC2shDgJAIAEgC0YNACAAIApqIQhBACEJIAtBAWogAUcEQCAOQX5xIRQgECATaiENIAghBwNAIAcgDSkCADcCACAHQQhqIA1BCGooAgA2AgAgB0EMaiASIAlB/v///wNzQQxsaiITKQIANwIAIAdBFGogE0EIaigCADYCACANQRhrIQ0gB0EYaiEHIBQgCUECaiIJRw0ACwsgDkEBcUUNACAIIAlBDGxqIgcgEiAJQX9zQQxsaiIIKQIANwIAIAdBCGogCEEIaigCADYCAAsgC0UNACABIAtJBEAgEUEANgIoIBFBATYCHCARQfC6wAA2AhggEUIENwIgIBFBGGpB+LrAABDNAQALIAAgCmogDiACIAMgBCARQQhqIAYQDSALIgFBIUkNAgwBCyABIANLDQJBACENIAAhByACIAFBDGwiEmoiDiELA0AgACAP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wAA2AgBB1N7AAEHM3sAANgIAQdzewABB1N7AADYCAEHo3sAAQdzewAA2AgBB5N7AAEHc3sAANgIAQfDewABB5N7AADYCAEHs3sAAQeTewAA2AgBB+N7AAEHs3sAANgIAQfTewABB7N7AADYCAEGA38AAQfTewAA2AgBB/N7AAEH03sAANgIAQYjfwABB/N7AADYCAEGE38AAQfzewAA2AgBBkN/AAEGE38AANgIAQYzfwABBhN/AADYCAEGY38AAQYzfwAA2AgBBlN/AAEGM38AANgIAQaDfwABBlN/AADYCAEGo38AAQZzfwAA2AgBBnN/AAEGU38AANgIAQbDfwABBpN/AADYCAEGk38AAQZzfwAA2AgBBuN/AAEGs38AANgIAQazfwABBpN/AADYCAEHA38AAQbTfwAA2AgBBtN/AAEGs38AANgIAQcjfwABBvN/AADYCAEG838AAQbTfwAA2AgBB0N/AAEHE38AANgIAQcTfwABBvN/AADYCAEHY38AAQczfwAA2AgBBzN/AAEHE38AANgIAQeDfwABB1N/AADYCAEHU38AAQczfwAA2AgBB6N/AAEHc38AANgIAQdzfwABB1N/AADYCAEHw38AAQeTfwAA2AgBB5N/AAEHc38AANgIAQfjfwABB7N/AADYCAEHs38AAQeTfwAA2AgBBgODAAEH038AANgIAQfTfwABB7N/AADYCAEGI4MAAQfzfwAA2AgBB/N/AAEH038AANgIAQZDgwABBhODAADYCAEGE4MAAQfzfwAA2AgBBmODAAEGM4MAANgIAQYzgwABBhODAADYCAEGU4MAAQYzgwAA2AgBBsODAACAJQQ9qQXhxIgNBCGsiADYCACAAIAhBKGsiASAJIANrakEIaiIAQQFyNgIEQajgwAAgADYCACABIAlqQSg2AgRBvODAAEGAgIABNgIADAcLQYTewAAhAQJAA0AgASgCACIAIAEoAgQiA2ogCUcEQCABKAIIIgENAQwCCwsgCSAKTQ0AIAAgCksNACABKAIMIgBBAXENACAAQQF2IAZGDQMLQcDgwABBwODAACgCACIAIAkgACAJSRs2AgAgCCAJaiEAQYTewAAhAQJAAkADQCAAIAEoAgAiA0cEQCABKAIIIgENAQwCCwsgASgCDCIAQQFxDQAgAEEBdiAGRg0BC0GE3sAAIQEDQAJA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IAwgACkCMDcDCEEkIQYgAEEkaiERIAAgAUEkbCIaaiEUIAkoAgAhEiAAKAIsIRggACkCJCEeQQAhB0EAIQgDQCARIAhBJGxqIgVBIGoiFSgCACEWIAVBGGoiFykCACEfIAVBEGoiGSkCACEgIAVBCGoiGykCACEhIAAgB2oiAkEkaiAFKQIANwIAIAJBLGogITcCACACQTRqICA3AgAgAkE8aiAfNwIAIAJBxABqIBY2AgAgAkHQAGoiFigCACEcIBUgAkHoAGooAgA2AgAgFyACQeAAaikCADcCACAZIAJB2ABqKQIANwIAIBsgFikCADcCACAFIAJByABqKQIANwIAIAYiBUEkaiEGIAggEiAcTmohCCAAIAdBJGoiB2oiAkHIAGogFEkNAAsgByAaQcgAayIaRgR/IAJBJGoFA0AgESAIQSRsaiIGQSBqIgcoAgAhFCAGQRhqIhUpAgAhHyAGQRBqIhYpAgAhICAGQQhqIhcpAgAhISAAIAVqIgJBJGogBikCADcCACACQSxqICE3AgAgAkE0aiAgNwIAIAJBPGogHzcCACACQcQAaiAUNgIAIAJB0ABqIhQoAgAhGSAHIAJB6ABqKAIANgIAIBUgAkHgAGopAgA3AgAgFiACQdgAaikCADcCACAXIBQpAgA3AgAgBiACQcgAaikCADcCACAIIBIgGU5qIQggGiAFQSRqIgVHDQALIAAgBWpBJGoLIQUgESAIQSRsaiICKQIAIR8gAkEIaiIGKQIAISAgAkEQaikCACEhIAJBGGopAgAhIiAFQSBqIAJBIGooAgA2AgAgBUEYaiAiNwIAIAVBEGogITcCACAFQQhqICA3AgAgBSAfNwIAIAYgGDYCACACIB43AgAgAiAMKQMINwIMIAJBFGogCikDADcCACACQRxqIAspAwA3AgAgCCASIBhOaiICIAFPDQQgDSAOKAIANgIAIA8gECkCADcDACALIBMpAgA3AwAgCiAJKQIANwMAIAwgACkCADcDCCAAIAJBJGxqIgVBIGoiBigCACEIIAVBGGoiBykCACEeIAVBEGoiESkCACEfIAVBCGoiEikCACEgIAAgBSkCADcCACAJICA3AgAgEyAfNwIAIBAgHjcCACAOIAg2AgAgBiANKAIANgIAIAcgDykDADcCACARIAspAwA3AgAgEiAKKQMANwIAIAUgDCkDCDcCACACQX9zIAFqIQFBAAwBCyAMQShqIg4gAEEgaiIPKAIANgIAIAxBIGoiECAAQRhqIhMpAgA3AwAgDEEYaiILIABBEGoiESkCADcDACAMQRBqIgogAEEIaiINKQIANwMAIAwgACkCADcDCCAAIAZqIgVBIGoiBigCACEIIAVBGGoiBykCACEeIAVBEGoiCSkCACEfIAVBCGoiEikCACEgIAAgBSkCADcCACANICA3AgAgESAfNwIAIBMgHjcCACAPIAg2AgAgBiAOKAIANgIAIAcgECkDADcCACAJIAspAwA3AgAgEiAKKQMANwIAIAUgDCkDCDcCACAKIABBOGopAgA3AwAgCyAAQUBrKQIANwMAIAwgACkCMDcDCEEkIQYgAEEkaiESIAAgAUEkbCIUaiEVIA0oAgAhGCAAKAIsIRogACkCJCEeQQAhB0EAIQgDQCASIAhBJGxqIglBIGoiFigCACEXIAlBGGoiGSkCACEfIAlBEGoiGykCACEgIAlBCGoiHCkCACEhIAAgB2oiBUEkaiAJKQIANwIAIAVBLGogITcCACAFQTRqICA3AgAgBUE8aiAfNwIAIAVBxABqIBc2AgAgBUHQAGoiFygCACEdIBYgBUHoAGooAgA2AgAgGSAFQeAAaikCADcCACAbIAVB2ABqKQIANwIAIBwgFykCADcCACAJIAVByABqKQIANwIAIAYiBUEkaiEGIAggGCAdSmohCCAAIAdBJGoiB2oiCUHIAGogFUkNAAsgByAUQcgAayIURgR/IAlBJGoFA0AgEiAIQSRsaiIHQSBqIgkoAgAhFSAHQRhqIhYpAgAhHyAHQRBqIhcpAgAhICAHQQhqIhkpAgAhISAAIAVqIgZBJGogBykCADcCACAGQSxqICE3AgAgBkE0aiAgNwIAIAZBPGogHzcCACAGQcQAaiAVNgIAIAZB0ABqIhUoAgAhGyAJIAZB6ABqKAIANgIAIBYgBkHgAGopAgA3AgAgFyAGQdgAaikCADcCACAZIBUpAgA3AgAgByAGQcgAaikCADcCACAIIBggG0pqIQggFCAFQSRqIgVHDQALIAAgBWpBJGoLIQYgEiAIQSRsaiIFKQIAIR8gBUEIaiIHKQIAISAgBUEQaikCACEhIAVBGGopAgAhIiAGQSBqIAVBIGooAgA2AgAgBkEYaiAiNwIAIAZBEGogITcCACAGQQhqICA3AgAgBiAfNwIAIAcgGjYCACAFIB43AgAgBSAMKQMINwIMIAVBFGogCikDADcCACAFQRxqIAspAwA3AgAgCCAYIBpKaiIGIAFPDQMgDiAPKAIANgIAIBAgEykCADcDACALIBEpAgA3AwAgCiANKQIANwMAIAwgACkCADcDCCAAIAZBJGxqIgVBIGoiCCgCACEHIAVBGGoiCSkCACEeIAVBEGoiEikCACEfIAVBCGoiGCkCACEgIAAgBSkCADcCACANICA3AgAgESAfNwIAIBMgHjcCACAPIAc2AgAgCCAOKAIANgIAIAkgECkDADcCACASIAspAwA3AgAgGCAKKQMANwIAIAUgDCkDCDcCACAAIAYgAiADIAQQHCABIAZBf3NqIQEgBQshAiAFQSRqIQAgAUEhTw0ACwsgACEGIwBBwA1rIgUkAAJAIAEiCEECSQ0AQQEhASAIQQF2IQsCQCAIQQhPBEAgBUEIaiAAQewAQcgAIABB9ABqKAIAIABB0ABqKAIASCICG2oiASAAIABBLGooAgAiCiAAQQhqKAIAIglIQSRsaiIDIAFBCGooAgAgA0EIaigCAEgiBBsiAEEIaikCADcDACAFQRBqIABBEGopAgA3AwAgBUEYaiAAQRhqKQIANwMAIAVBIGogAEEgaigCADYCACAFIAApAgA3AwAgBUHEAGogBkHIAEHsACACG2oiByAGIAkgCkxBJGxqIgIgASAEGyAHQQhqKAIAIAJBCGooAgBIIgobIgkgAyABIAIgChsgBBsiASAJQQhqKAIAIAFBCGooAgBIIgMbIgBBIGooAgA2AgAgBUE8aiAAQRhqKQIANwIAIAVBNGogAEEQaikCADcCACAFQSxqIABBCGopAgA3AgAgBUHQAGogASAJIAMbIgFBCGopAgA3AwAgBUHYAGogAUEQaikCADcDACAFQeAAaiABQRhqKQIANwMAIAVB6ABqIAFBIGooAgA2AgAgBSAAKQIANwIkIAUgASkCADcDSCAFQYwBaiACIAcgChsiAEEgaigCADYCACAFQYQBaiAAQRhqKQIANwIAIAVB/ABqIABBEGopAgA3AgAgBUH0AGogAEEIaikCADcCACAFIAApAgA3AmwgBiALQSRsIg5qIgAgAEEsaigCACICIABBCGooAgAiBEhBJGxqIgMgAEHsAEHIACAAQfQAaigCACAAQdAAaigCAEgiBxtqIgEgACACIAROQSRsaiICIABByABB7AAgBxtqIgRBCGooAgAgAkEIaigCAEgiBxsgAUEIaigCACADQQhqKAIASCIKGyIJQQhqKAIAIQ8gBCACIAEgChsgBxsiDUEIaigCACEQIAUgDmoiAEEgaiABIAMgChsiAUEgaigCADYCACAAQRhqIAFBGGopAgA3AgAgAEEQaiABQRBqKQIANwIAIABBCGogAUEIaikCADcCACAAIAEpAgA3AgAgACANIAkgDyAQSiIDGyIBKQIANwIkIABBxABqIAFBIGooAgA2AgAgAEE8aiABQRhqKQIANwIAIABBNGogAUEQaikCADcCACAAQSxqIAFBCGopAgA3AgAgAEHoAGogCSANIAMbIgFBIGooAgA2AgAgAEHgAGogAUEYaikCADcCACAAQdgAaiABQRBqKQIANwIAIABB0ABqIAFBCGopAgA3AgAgACABKQIANwJIIABBjAFqIAIgBCAHGyIBQSBqKAIANgIAIABBhAFqIAFBGGopAgA3AgAgAEH8AGogAUEQaikCADcCACAAQfQAaiABQQhqKQIANwIAIAAgASkCADcCbEEEIQEMAQsgBUEgaiAGQSBqKAIANgIAIAVBGGogBkEYaikCADcDACAFQRBqIAZBEGopAgA3AwAgBUEIaiAGQQhqKQIANwMAIAUgBikCADcDACAFIAtBJGwiAmoiACACIAZqIgIpAgA3AgAgAEEIaiACQQhqKQIANwIAIABBEGogAkEQaikCADcCACAAQRhqIAJBGGopAgA3AgAgAEEgaiACQSBqKAIANgIACyABIAtJBEAgAUEkbCECIAFBAWohAyABIQADQCAFIABBJGwiBGoiACAEIAZqIgQpAgA3AgAgAEEgaiAEQSBqKAIANgIAIABBGGogBEEYaikCADcCACAAQRBqIARBEGopAgA3AgAgAEEIaiAEQQhqKQIAIh43AgAgHqciCSAAQRxrKAIASARAIARBDGohCiAAKQIAIR4gAiEAAn8DQCAAIAVqIgQgBEEkayIHKQIANwIAIARBIGogB0EgaigCADYCACAEQRhqIAdBGGopAgA3AgAgBEEQaiAHQRBqKQIANwIAIARBCGogB0EIaikCADcCACAFIABBJEYNARogAEEkayEAIAkgBEFAaigCAEgNAAsgACAFagsgHjcCACAEQRxrIAk2AgAgBEEYayIAIAopAgA3AgAgAEEIaiAKQQhqKQIANwIAIABBEGogCkEQaikCADcCAAsgAkEkaiECIAMiACALSSIEIABqIQMgBA0ACwsgBSALQSRsIgBqIQIgCCALayIQIAFLBEAgACAGaiETIAFBJGwhDSABQQFqIQNBJCEHIAIhBANAIAIgAUEkbCIBaiIAIAEgE2oiASkCADcCACAAQSBqIAFBIGooAgA2AgAgAEEYaiABQRhqKQIANwIAIABBEGogAUEQaikCADcCACAAQQhqIAFBCGopAgAiHjcCACAepyIPIABBHGsoAgBIBEAgAUEMaiEOIAApAgAhHiAHIQEgBCEAAn8DQCAAIA1qIgogCkEkayIJKQIANwIAIApBIGogCUEgaigCADYCACAKQRhqIAlBGGopAgA3AgAgCkEQaiAJQRBqKQIANwIAIApBCGogCUEIaikCADcCACACIAEgDUYNARogAUEkaiEBIABBJGshACAPIApBQGooAgBIDQALIAAgDWoLIB43AgAgCkEcayAPNgIAIApBGGsiACAOKQIANwIAIABBCGogDkEIaikCADcCACAAQRBqIA5BEGopAgA3AgALIAdBJGshByAEQSRqIQQgAyIBIBBJIgAgAWohAyAADQALCyACQSRrIQEgBiAIQSRsQSRrIgBqIQMgACAFaiEEIAUhAANAIAYgAiAAIAJBCGooAgAgAEEIaigCAEgiChsiBykCADcCACAGQQhqIAdBCGopAgA3AgAgBkEQaiAHQRBqKQIANwIAIAZBGGogB0EYaikCADcCACAGQSBqIAdBIGooAgA2AgAgA0EgaiABIAQgBEEIaigCACIJIAFBCGooAgAiDUgiDhsiB0EgaigCADYCACADQRhqIAdBGGopAgA3AgAgA0EQaiAHQRBqKQIANwIAIANBCGogB0EIaikCADcCACADIAcpAgA3AgAgAUFcQQAgDhtqIQEgBEFcQQAgCSANThtqIQQgAEEAQSQgChtqIQAgAkEkQQAgChtqIQIgA0EkayEDIAZBJGohBiALQQFrIgsNAAsgAUEkaiEDIAhBAXEEfyAGIAAgAiAAIANJIggbIgEpAgA3AgAgBkEgaiABQSBqKAIANgIAIAZBGGogAUEYaikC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gN3AACgCACIAQRAgABsRAAAACyAIQQFqIQggByAKSyAKQQFqIQoNAAsLIABBgICAgHg2AgAgAygC6AEhACADKALsASIBBEAgACECA0AgAigCACIEBEAgAkEEaigCACAEQQN0ELEBCyACQQxqIQIgAUEBayIBDQALCyADKALkASIBRQ0FIAAgAUEMbBCxAQwFCyABIARBwKXAABDYAQALIAcgBUGQp8AAELABAAsgAiAFQZCnwAAQsAEACyADIAY0AgQiFyAGNAIMIhl9IBdCP4ciHSAZQj+HIhx9IBcgGVStfSAGNAIIIhogBjQCACIbfCIYIBggGlStIBpCP4ciHiAbQj+HIh98fBCsASADQRBqIAY0AhQiGCAXfSAYQj+HIiAgHX0gFyAYVq19IBsgBjQCECIXfCIdIBsgHVatIB8gF0I/hyIbfHwQrAEgA0EgaiAZIBh9IBwgIH0gGCAZVq19IBcgGnwiGSAXIBlWrSAbIB58fBCsAQJAIAMpAyggAykDACIXIAMpAxB8IhkgF1StIAMpAwggAykDGHx8fCADKQMgIhcgGXwgF1StfEIAUwRAIAMoAuwBIgEgAygC5AFGDQEgAygC6AEgAUEMbGoiAiADKQLYATcCACACQQhqIANB4AFqKAIANgIAIABBCGogAUEBajYCACAAIAMpAuQBNwIADAQLIAAgAykC5AE3AgAgAEEIaiADQewBaigCADYCACAORQ0DIAYgDkEDdBCxAQwDCyADQeQBakHQpcAAEJ4BIAMoAugBIAFBDGxqIgIgAykC2AE3AgAgAkEIaiADQeABaigCADYCACAAQQhqIAFBAWo2AgAgACADKQLkATcCAAwCCyAAQQA2AgggAEKAgICAwAA3AgALIAMoAtgBIgBFDQAgAygC3AEgAEEDdBCxAQsgA0HwAWokAAuREgITfwx8IwBBIGsiCCQAIAhBCGogASACEDkCQAJAAkACQCADRAAAAAAAAAAAZQ0AIAgoAhAiBEEESQ0AAkACQCAEQQJ0Ig1BBBDWASILBEAgBEEBcSEGIARBAWsiBw0BQQAhAQwCC0EEIA1B7JvAABDYAQALIARB/v///wBxIQVBACEBIAshAgNAIAJBBGogASAEaiIJIARwNgIAIAIgCUEBayAEcDYCACACQQhqIQIgBSABQQJqIgFHDQALIAFBAWshCgsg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gMAANwIAIA4gBBCxASAJIA0QsQEgCyANELEBIAgoAggiAEUNECARIABBA3QQsQEMEAsgAiAEQZCowAAQsAEACyACIARBsKjAABCwAQALIAIgBEHAp8AAELABAAsgAiAEQdCnwAAQsAEACyABIARB4KfAABCwAQALIAUgBEHwqMAAELABAAsgBSAEQfCnwAAQsAEACyAFIARBwKjAABCwAQALIAUgBEHQqMAAELABAAsgAiAEQfCowAAQsAEACyABIARBgKnAABCwAQALIAIgBEHgqMAAELABAAsgASAEQfCowAAQsAEACyACIARBgKnAABCwAQALIAUgBEHwqMAAELABAAsgACAIKQIINwIAIABBCGogCEEQaigCADYCAAsgCEEgaiQADwtBASAEQaCnwAAQ2AEACyABIARB4KjAABCwAQAL0WICJ38JfiMAQbABayINJAAgDUGkAWogASACEDkgDSgCqAEhFgJAAkAgDSgCrAEiBUECTQRAIA0oAqQBIR8gAEEANgIIIABCgICAgMAANwIADAELIAUhGCAWIQIgBUEBayIDIQECQAJAAkACQAJAA0AgASAFTw0BIA1BQGsgFiABQQN0aiIBNAIEIiwgAkEEajQCACItfSAsQj+HIC1CP4d9ICwgLVStfSACNAIAIiwgATQCACItfCIuICwgLlatICxCP4cgLUI/h3x8EKwBIA0pA0AiLCArfCIrICxUrSANKQNIICp8fCEqIAJBCGohAiAEIgFBAWohBCAYQQFrIhgNAAtCACEsAkAgK1AgKkIAUyAqUBsNACAWIAVBA3QiAWohBkEAIQIgBUEBdiIEQQFHBEAgBEH+////B3EhB0EAIQQDQCABIBZqQQhrIggpAgAhKiAIIAQgFmoiCCkCADcCACAIICo3AgAgCEEIaiIIKQIAISogCCAGIAJB/v///wFzQQN0aiIIKQIANwIAIAggKjcCACABQRBrIQEgBEEQaiEEIAcgAkECaiICRw0ACwsgBUECcUUNACAWIAJBA3RqIgEpAgAhKiABIAYgAkF/c0EDdGoiASkCADcCACABICo3AgALIA0oAqQBIR9BACEEIAUhGCAWIQJCACEqIAMhAQJAA0AgASAFTw0BIA1BMGogFiABQQN0aiIBNAIEIisgAkEEajQCACItfSArQj+HIC1CP4d9ICsgLVStfSAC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IAQgBWoiBU0EQCAFIAZBmMXAABCwAQALAkAgCSAFQRRsaiICKAIQIAtHBEAgCEEESQ0EA0ACfwJAIAUgBkkEQCAFIARBAXYiAGshAiALIAkgBUEUbGoiAygCDCIIIAMoAhAiA3EgAyAIc0EBdWoiA04NASACDAILIAUgBkHIxcAAELABAAsgAiAGTw0FIAkgAkEUbGoiBygCCCICIAcoAgBGBEAgB0HoxcAAEKQBCyAHKAIEIAJBJGxqIgggASkCADcCACAIQSBqIAFBIGooAgA2AgAgCEEYaiABQRhqKQIANwIAIAhBEGogAUEQaikCADcCACAIQQhqIAFBCGopAgA3AgAgByACQQFqNgIIIAMgC0YNAyAAIAVqCyEFIARBA0sgACEEDQALDAQLIAIoAggiACACKAIARgRAIAJB+MXAABCkAQsgAigCBCAAQSRsaiIEIAEpAgA3AgAgBEEgaiABQSBqKAIANgIAIARBGGogAUEYaikCADcCACAEQRBqIAFBEGopAgA3AgAgBEEIaiABQQhqKQIANwIAIAIgAEEBajYCCAsPCyAHIAZBuMTAABCwAQALIAIgBkHYxcAAELABAAsgBSAGSQRAIAkgBUEUbGoiAigCCCIAIAIoAgBGBEAgAkG4xcAAEKQBCwwBCyAFIAZBqMXAABCwAQALIAIoAgQgAEEkbGoiBCABKQIANwIAIARBIGogAUEgaigCADYCACAEQRhqIAFBGGopAgA3AgAgBEEQaiABQRBqKQIANwIAIARBCGogAUEIaikCADcCACACIABBAWo2AggLzwoCE38CfiMAQdACayISJAACQCABQQJJDQBCgICAgICAgIDAACABrSIZgCIaIBl+QoCAgICAgICAwABSrQJ/IAFBgSBPBEAgARDGAQwBC0HAACABIAFBAXZrIgYgBkHAAE8bCyERIBp8IRogAEEUayEWIABBLGohF0EBIQkDQEEBIQhBACETIAEgDksEQCAAIA5BFGwiDGohBwJ/AkAgASAOayIIIBFJDQACQCAIQQJJBEAgCCELDAELAkACQAJAAkACQAJAIAdBGGooAgAiBiAHQQRqKAIASCIPRQRAIAhBAkYNBCAMIBdqIQ1BAiELA0AgBiANKAIAIgZKDQMgDUEUaiENIAggC0EBaiILRw0ACwwBCyAIQQJGDQIgDCAXaiENQQIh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AwggCSABICChRAAAAAAAAHBBoiIBOQMQIAlCADcDICAJQgA3AxggCUEYaiESIwBBsARrIgMkACADQgA3A5gBIANCADcDkAEgA0IANwOIASADQgA3A4ABIANCADcDeCADQgA3A3AgA0IANwNoIANCADcDYCADQgA3A1ggA0IANwNQIANCADcDSCADQgA3A0AgA0IANwM4IANCADcDMCADQgA3AyggA0IANwMgIANCADcDGCADQgA3AxAgA0IANwMIIANCADcDACADQgA3A7gCIANCADcDsAIgA0IANwOoAiADQgA3A6ACIANCADcDmAIgA0IANwOQAiADQgA3A4gCIANCADcDgAIgA0IANwP4ASADQgA3A/ABIANCADcD6AEgA0IANwPgASADQgA3A9gBIANCADcD0AEgA0IANwPIASADQgA3A8ABIANCADcDuAEgA0IANwOwASADQgA3A6gBIANCADcDoAEgA0IANwPYAyADQgA3A9ADIANCADcDyAMgA0IANwPAAyADQgA3A7gDIANCADcDsAMgA0IANwOoAyADQgA3A6ADIANCADcDmAMgA0IANwOQAyADQgA3A4gDIANCADcDgAMgA0IANwP4AiADQgA3A/ACIANCADcD6AIgA0IANwPgAiADQgA3A9gCIANCADcD0AIgA0IANwPIAiADQgA3A8ACIANB4ANqQQBB0AD8CwBBgNrAACgCACIMQQNBAkEBIAIbIAFEAAAAAAAAAABiGyICQQFrIgtqIQUgBEEUdkGWCGsiBEEDa0EYbSIGQQAgBkEAShsiDiALayEGIA5BAnQgAkECdGtBkNrAAGohCEEAIQIDQCADIAJBA3RqIAZBAEgEfEQAAAAAAAAAAAUgCCgCALcLOQMAIAIgBUkiCgRAIAhBBGohCCAGQQFqIQYgAiAKaiICIAVNDQELC0EAIQYDQCAGIAtqIQVEAAAAAAAAAAAhAUEAIQIDQAJAIAEgCSACQQN0aisDACADIAUgAmtBA3RqKwMAoqAhASACIAtPDQAgAiACIAtJaiICIAtNDQELCyADQcACaiAGQQN0aiABOQMAIAYgDEkiAgRAIAIgBmoiBiAMTQ0BCwtEAAAAAAAA8H9EAAAAAAAA4H8gBCAOQWhsaiIKQRhrIgVB/g9LIhMbRAAAAAAAAAAARAAAAAAAAGADIAVBuXBJIhQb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CCAMaiIJLQAABEAgCUEAOgAAIApBAWshCgsgAyAMaiIJLQAADQUMBgsgBUEBOgAAIApBAWohCiAGIANBDGxqIgMoAgghCCADKAIEIQQgAygCACEDDAYLIAMgAkGYzcAAELABAAsgCCACQdjMwAAQsAEACyADIAJB6MzAABCwAQALIAggAkH4zMAAELABAAsgCUEAOgAAIApBAWshCgsgAiAFTQ0BIAdBAWshByADIAsgBCALRhshCyAFIAxqIgQtAAAEQCAEQQA6AAAgCkEBayEKCyAFIQQLIAcgCksNAQwGCwsgBSACQYjNwAAQsAEACyAAQYCAgIB4NgIADwtBASACQfjLwAAQ2AEACyAEIANB6MvAABDYAQALIAMgAkGozcAAELABAAsgB0EDdCEDQQAhBAJAAkAgB0H/////AUsNACADQfz///8HSw0AQQQhBCADQQQQ1gEiBUUNACADQQhrIgQEQCAFQQAgBPwLAAsgBCAFakIANwIAIAIgC00NASAFIAdBA3RqIQggByEDIAUhBAJAAkADQCADRSAEIAhGciIKDQEgBiALQQxsaiINKAIEIg4gAk8NAiADQQFrIglBACADIAlPGyEDIA0oAgAhCyAEIAEgDkEDdGopAgA3AgAgBEEAQQggChtqIQQgAiALSw0ACyALIAJBuMzAABCwAQALIAAgBzYCCCAAIAU2AgQgACAHNgIADAMLIA4gAkGozMAAELABAAsgBCADQYjMwAAQ2AEACyALIAJBmMzAABCwAQALIAwgAhCxASAGIA9BDGwQsQELjAgCEn8EfiMAQTBrIgckAAJAIARBAUsgAkECT3FFBEAgAEEANgIIIABCgICAgMAANwIADAELIAFBCGohCUEBIQUDQAJAIAIgDCILSwRAIAUhDCAJQQRqKAIAIg0gASALQQN0aiIIKAIEIgZIDQEgBiANRwRAIAshDAwCCyALIQwgCSgCACAIKAIATg0BIAUhDAwBCyALIAJBgKLAABCwAQALIAlBCGohCSACIAVBAWoiBUcNAAtBACELIARBAk8EQCADQQhqIQlBASEFA0ACQCAEIAsiBksEQCAFIQsgCUEEaigCACIOIAMgBkEDdGoiDSgCBCIISA0BIAggDkcEQCAGIQsMAgsgBiELIAkoAgAgDSgCAE4NASAFIQsMAQsgBiAEQYCiwAAQsAEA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AiAEIAunIgVNDQMgAigCACEIIAIgBiAFQQJ0aiIFKAIANgIAIAUgCDYCACACQQRrIQIgDEIBfSEMIA0hCiADIgVBAUsNAAsgACAKNwMYCyABIARsIQggACsDCCEOIAArAwAhDyAAKAIwIQEgACgCLCEFQQAhAgJAAkACQAJAA0AgAiAHRwRAIAIgBmooAgAiACAIakEBdCIEIAFPDQQgBEEBciIDIAFPDQUgAkEEaiECIAUgBEEDdGorAwAgD2NFDQEgBSADQQN0aisDACAOY0UNAQwCCwtBACEAIAlFDQELIAYgCUECdBCxAQsgAA8LIAQgAUGAoMAAELABAAsgAyABQZCgwAAQsAEACyAAIApC64fWhejIoeThAH03AxggBUEBayAEQaCgwAAQsAEACyAAIApC64fWhejIoeThAH03AxggBSAEQaCgwAAQsAEACyACIAdB7JvAABDYAQALvQUCA34JfyAAQdAAQfgAIABBgAFqKQMAQgAgACgCeBsiAkI/h0IBiCAChSAAQdgAaikDAEIAIAAoAlAbIgJCP4dCAYggAoVTIgUbaiIHIAAgAEEwaikDAEIAIAAoAigbIgJCP4dCAYggAoUiAiAAQQhqKQMAQgAgACgCABsiA0I/h0IBiCADhSIDWUEobGoiBiAAQfgAQdAAIAUbaiIFIAVBCGopAwBCACAFKAIAGyIEQj+HQgGIIASFIAAgAiADU0EobGoiAEEIaikDAEIAIAAoAgAbIgJCP4dCAYggAoVTIgobIAdBCGopAwBCACAHKAIAGyICQj+HQgGIIAKFIAZBCGopAwBCACAGKAIAGyICQj+HQgGIIAKFUyILGyIIKAIAIQwgCEEIaikDACECIAAgBSAGIAsbIAobIgkoAgAhDSAJQQhqKQMAIQMgAUEgaiAFIAAgChsiAEEgaikDADcDACABQRhqIABBGGopAwA3AwAgAUEQaiAAQRBqKQMANwMAIAFBCGogAEEIaikDADcDACABIAApAwA3AwAgASAIIAkgAkIAIAwbIgJCP4dCAYggAoUgA0IAIA0bIgJCP4dCAYggAoVTIgUbIgApAwA3AyggAUHIAGogAEEgaikDADcDACABQUBrIABBGGopAwA3AwAgAUE4aiAAQRBqKQMANwMAIAFBMGogAEEIaikDADcDACABQfAAaiAJIAggBRsiAEEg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AQNAIAIgASgCACICSg0CIAFBCGohASAHIABBAWoiAEcNAAsMAgtBAiEAIAdBAkYNACAJQRRqIQEDQCACIAEoAgAiAkwNASABQQhqIQEgByAAQQFqIgBHDQALDAELIAAgB0cNAQsgCEUNAiAJIAdBA3QiAmohBkEAIQAgB0EBdiIBQQFHBEAgAUH+////B3EhC0EAIQEDQCACIAlqQQhrIggpAgAhESAIIAEgCWoiCCkCADcCACAIIBE3AgAgCEEIaiIIKQIAIREgCCAGIABB/v///wFzQQN0aiIIKQIANwIAIAggETcCACACQRBrIQIgAUEQaiEBIAsgAEECaiIARw0ACwsgB0ECcUUNAiAJIABBA3RqIgEpAgAhESABIAYgAEF/c0EDdGoiACkCADcCACAAIBE3AgAMAgsgCSAHQQAgB0EBcmdBAXRBPnMgBhAHDAELAkAgBwRAIAdBAUcEQCAJIAdBA3RqIQsgCUEIIgFqIQIDQCACQQRqKAIAIgYgAkEEaygCAEgEQCACNQIAIREgASEAAn8DQCAAIAlqIgggCEEIaykCADcCACAJIABBCEYNARogAEEIayEAIAYgCEEMaygCAEgNAAsgACAJagsgBq1CIIYgEYQ3AgALIAFBCGohASACQQhqIgIgC0cNAAsLDAELAAsLAkACQCAEQQJPBEAgBEEVTwRAIApBDGohBkEAIQgjAEGAIGsiCyQAAkACQEGAtRggBCAEQYC1GE8bIgAgBCAEQQF2ayICIAAgAksbIgBBzQFPBEBBMCAAIABBME0bQRRsIQEgAkHmzJkzSw0CAkAgAUUEQEEAIQBBBCECDAELQQQhCCABQQQQ1gEiAkUNAwsgAyAEIAIgACAEQcEASSAGEDAgAiAAQRRsELEBDAELIAMgBCALQcwBIARBwQBJIAYQMAsgC0GAIGokAAwDCyAIIAFBmLvAABDYAQALQQAhBiADQRRqIQAgAyAEQRRsaiENIwBBEGsiCEEIaiELIAMhAQNAIAAgAUEYaigCACIMIAFBBGooAgBIBEAgCyABQSRqKAIANgIAIAggASkCHDcDACABKAIUIQ4gBiEAAn8DQCAAIANqIgFBFGogASkCADcCACABQSRqIAFBEGoiDygCADYCACABQRxqIAFBCGoiECkCADcCACADIABFDQEaIABBFGshACAMIAFBEGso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JGxqIgAoAgRHBEAgACACNgIIIAIPCyAAIAI2AgQgAguEAwEEfwJAAkACQCABQYACTwRAIAAoAhghAwJAAkAgACAAKAIMIgFGBEAgAEEUQRAgACgCFCIBG2ooAgAiAg0BQQAhAQwCCyAAKAIIIgIgATYCDCABIAI2AggMAQsgAEEUaiAAQRBqIAEbIQQDQCAEIQUgAiIBQRRqIAFBEGogASgCFCICGyEEIAFBFEEQIAIbaigCACICDQALIAVBADYCAAsgA0UNAgJAIAAoAhwiAkECdEGE3cAAaiIEKAIAIABHBEAgAygCECAARg0BIAMgATYCFCABDQMMBAsgBCABNgIAIAFFDQQMAgsgAyABNgIQIAENAQwCCyAAKAIMIgIgACgCCCIARwRAIAAgAjYCDCACIAA2AggPC0Gc4MAAQZzgwAAoAgBBfiABQQN2d3E2AgAPCyABIAM2AhggACgCECICBEAgASACNgIQIAIgATYCGAsgACgCFCIARQ0AIAEgADYCFCAAIAE2AhgPCw8LQaDgwABBoODAACgCAEF+IAJ3cTYCAAvCAgEBfyMAQZABayICJAACQAJAAkAgAUUEQCAARQ0BIABBCGsiASgCAEEBRw0CIAJByABqIABByAD8CgAAIAFBADYCAAJAIAFBf0YNACAAQQRrIgAgACgCAEEBayIANgIAIAANACABQdAAELEBCyACQUBrIAJBiAFqKQMANwMAIAJBOGogAkGAAWopAwA3AwAgAkEwaiACQfgAaikDADcDACACQShqIAJB8ABqKQMANwMAIAJBIGogAkHoAGopAwA3AwAgAkEYaiACQeAAaikDADcDACACQRBqIAJB2ABqKQMANwMAIAIgAikDUDcDCCACQQhqEKcBDAMLIABFDQAgAEEIayIAIAAoAgBBAWsiATYCACACIAA2AkggAQ0CIAJByABqEL8BDAILEOMBAAtBwLHAAEE/EOQBAAsgAkGQAWokAAuQAwECfyAAIAFqIQICQAJAIAAoAgQiA0EBcQ0AIANBAnFFDQEgACgCACIDIAFqIQEgACADayIAQazgwAAoAgBGBEAgAigCBCIDQQNxQQNHDQEgAiADQX5xNgIEIAAgAUEBcjYCBEGk4MAAIAE2AgAgAiABNgIADAILIAAgAxBxCwJAAkACQCACKAIEIgNBAnFFBEAgAkGw4MAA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AyAAa0H//wNxIQADQCAAIARB//8DcUsEQCAEQQFqIQQgBUEwIAkoAhARAgBFDQEMAwsLIAUgCiAGIAkoAgwRBAANASABIAw3AghBAAwCC0EBIQIgASgCACIAIAEoAgQiASALIAcQvgENACAAIAogBiABKAIMEQQAIQILIAILIAhBEGokAAuIAgEGfyADQQhPBEAgACAAIANBA3YiA0EwbCIEaiAAIANB1ABsIgVqIAMQfiEAIAEgASAEaiABIAVqIAMQfiEBIAIgAiAEaiACIAVqIAMQfiECCyABQQRqKAIAIQcgAEEEaigCACEIAn8CQCAAKAIAIgQgASgCACIFRwRAIAQgBUgNAUEADAILIAcgCEoNAEEADAELQQELIQMgAkEEaigCACEJAkACQAJAAkAgAigCACIGIARHBEAgBCAGTg0BDAILIAggCUgNAQsgAw0CDAELIANFDQELIAIgAQJ/AkAgBSAGRwRAIAUgBkgNAUEADAILIAcgCUgNAEEADAELQQELIANzGyEACyAAC4kCAQZ/IANBCE8EQCAAIAAgA0EDdiIDQdAAbCIEaiAAIANBjAFsIgVqIAMQfyEAIAEgASAEaiABIAVqIAMQfyEBIAIgAiAEaiACIAVqIAMQfyECCyABQQRqKAIAIQcgAEEEaigCACEIAn8CQCAAKAIAIgQgASgCACIFRwRAIAQgBUgNAUEADAILIAcgCEoNAEEADAELQQELIQMgAkEEaigCACEJAkACQAJAAkAgAigCACIGIARHBEAgBCAGTg0BDAILIAggCUgNAQsgAw0CDAELIANFDQELIAIgAQJ/AkAgBSAGRwRAIAUgBkgNAUEADAILIAcgCUgNAEEADAELQQELIANzGyEACyAAC6gKAgl/AX4jAEGQAWsiDCQAIAxBCGohDyAEIRFBACEEIwBBkAFrIgskACADQQN0IQ4CQAJAAkACQAJAIANB/////wFLDQAgDkH4////B0sNAAJAIA5FBEBBCCEQDAELQQghDSADIQQgDkEIENYBIhBFDQELIA4EQCAQIAIgDvwKAAALIAsgAzYCMCALIBA2AiwgCyAENgIoIAsgATkDCCALIAA5AwAgCyAHOQMQQQAhDSALQQA2AjwgC0KAgICAgAE3AjQgC0ECIAYgBkECTBs2AiAgC0EBIAggCEEBTBs2AiQgC0KV+Kn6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QQR0IQNBACEBAkACQAJAAkACQCAZQf////8BSw0AIANB+P///wdLDQACQCADRQRAQQghCkEAIQkMAQtBCCEBIAIhCSADQQgQ1gEiCkUNAQsgDkEANgIwIA4gCjYCLCAOIAk2AigCQAJAIBlB/v///wFxBEBBACEJQQAgAkH/////AHFBAXRrIQJBcCEBQQAhAwNAIAEgI2oiBEEYaisDACErIARBEGorAwAhLCAOKAIoIANGBEAgDkEoakGMncAAEJcBIA4oAiwhCgsgASAKaiIEQRhqICs5AwAgBEEQaiAsOQMAIA4gA0EBaiIDNgIwIAlBCGohCSABQRBqIQEgAkECaiICDQALIA4oAiwhAgJAIANBA08EQCADQQFrIQpBACEGIAIhBCADIQcCQANAIAMgCk0NASAqIAIgCkEEdGoiCisDACAEKwMAoCAKKwMIIARBCGorAwChoqAhKiAEQRBqIQQgBiIKQQFqIQYgB0EBayIHDQALIAsgKkQAAAAAAADgP6KZIjE5A5ABDAILIAogA0GwnsAAELABAAsgC0IANwOQASADRQ0HCyACKwMIISogAisDACErIAENASAqISwgKyEtDAILIAtCADcDkAEMBQsgASACakEQaiEEIAJBEGohASArIS0gKiEsA0AgAUEIaisDACEuAkAgKyABKwMAIjBkBEAgMCErDAELIC0gMGNFDQAgMCEtCwJAICogLmQEQCAuISoMAQsgLCAuY0UNACAuISwLIAQgAUEQaiIBRw0ACwsgCyAtICuhIisgMSArRAAAAAAAAAAAZBs5A5gBRAAAAAAAAPA/RAAAAAAAAPA/ICwgKqGZIiwgLCArmSIqICogLGMbICogKmIbIiogKkQAAAAAAADwP2MbICogKmIbISoCQCAQRQ0AAkAgEEEDdCIHQQhrIgZBGHFBGEYEQCAFIQEMAQtBACAGQQN2QQFqQQNxayEEIAUhAQNAIAErAwCZIisgKiAqICtjGyEqIAFBCGohASAEQQFqIgQNAAsLIAZBGEkNACAFIAdqIQQDQCABQRhqKwMAmSIrIAFBEGorAwCZIiwgAUEIaisDAJkiLSABKwMAmSIxICogKiAxYxsiKiAqIC1jGyIqICogLGMbIiogKiArYxshKiABQSBqIgEgBEcNAAsLIAtEAAAAAABq+EBEAAAAAAAA8D9EAAAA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AhggAUEIakEIIAkgAUEUahCuASABKAIIQQFGBEAgASgCDCABKAIQQfybwAAQ2AEACyABKAIMIQMgAiAGNgIAIAIgAzYCBCABQSBqJAALIA4oAqgBIARByABsaiIBIDM5AzAgASAyOQMoIAEgLjkDICABIDE5AxggASAwOQMQIAEgOTkDCCABIDo5AwAgASAOKQOwATcDOCABQUBrIA5BuAFqKAIANgIAIA4gBEEBajYCrAEgByAeELEBIAogCiAPSSIBaiECIAohBiABDQEMBgsLQQggHkHsm8AAENgBAAsgASAEQbCewAAQsAEAC0EIIBZB7JvAABDYAQALIAEgEUGwnsAAELABAAsMCgsgDigCoAEiASAOKAKYAUYEQCAOQZgBakHcm8AAEJ4BCyAOKAKcASABQQxsaiICIA4pAqQBNwIAIAJBCGogDkGsAWooAgA2AgAgDiABQQFqNgKgASAhIAggIUsiAWohISABDQALDAcLIAogAUHsmsAAENgBAAsgAyACQdyawAAQ2AEAC0EAIQEgE0UNAUEBIQMgE0EBRg0CIB8oAgAhAiAbKwMAISogGysDCCErIAQEfyAJBSAOQYABakGcm8AAEJgBIA4oAoQBCyACNgIAIA5BATYCiAEgDigClAEiACAOKAKMAUYEQCAOQYwBakGsm8AAEJcBCyAOKAKQASAAQQR0aiIAICs5AwggACAqOQMAQQAhCSACIBdJDQMLIAIgF0G8m8AAELABAAsgASATQfyawAAQsAEACyADIBNBjJvAABCwAQALIAkgIEHMm8AAENgBAAsgDkHwAGoiASAOQYgBaigCADYCACAOIA4pAoABNwNoIAsoAsQBIgIEQCALKALIASACQQJ0ELEBCyALQcQBaiICIA4pA2g3AgAgAkEIaiABKAIANgIAIAsoAtABIgEEQCALKALUASABQQR0ELEBCyALQdABaiIBIA4pAowBNwIAIAFBCGogDkGUAWooAgA2AgAgCygC3AEiAQRAIAsoAuABIAEQsQELIAtB3AFqIgEgDikCRDcCACABQQhqIA5BzABqKAIANgIAIAtB6AFqEJIBIAtB8AFqIA5BQGsoAgA2AgAgCyAOKQI4NwLoASALKAL4ASEDIAsoAvwBIgcEQEEAIQkDQCADIAlBDGxqIgQoAgQhBiAEKAIIIgEEQCAGQTxqIQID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AiAFNwIYIAJBDGpBqNDAACACQRhqEFoaIAJBCGogBCgCACIDNgIAIAIgAikCDCIFNwMAIAFBCGogAzYCACABIAU3AgALIABBnNHAADYCBCAAIAE2AgAgAkEwaiQAC5EBAQR/IAAoAigiAQRAIAAoAiwgAUEDdBCxAQsgACgCOCEDIAAoAjwiBARAIANBIGohAQNAIAFBEGsoAgAiAgRAIAFBDGsoAgAgAkECdBCxAQsgAUEEaygCACICBEAgASgCACACQQJ0ELEBCyABQShqIQEgBEEBayIEDQALCyAAKAI0IgAEQCADIABBKGwQsQELC4sBAQJ/IANBCE8EQCAAIAAgA0EDdiIDQZABbCIEaiAAIANB/AFsIgVqIAMQqAEhACABIAEgBGogASAFaiADEKgBIQEgAiACIARqIAIgBWogAxCoASECCyAAIAIgASAAQQhqKAIAIgAgAUEIaigCACIBSCIDIAEgAkEIaigCACICSHMbIAMgACACSHMbC4sBAQJ/IANBCE8EQCAAIAAgA0EDdiIDQdAAbCIEaiAAIANBjAFsIgVqIAMQqQEhACABIAEgBGogASAFaiADEKkBIQEgAiACIARqIAIgBWogAxCpASECCyAAIAIgASAAQQRqKAIAIgAgAUEEaigCACIBSCIDIAEgAkEEaigCACICSHMbIAMgACACSHMbC4kBAQJ/IANBCE8EQCAAIAAgA0EDdiIDQQV0IgRqIAAgA0E4bCIFaiADEKoBIQAgASABIARqIAEgBWogAxCqASEBIAIgAiAEaiACIAVqIAMQqgEhAgsgACACIAEgAEEEaigCACIAIAFBBGooAgAiAUgiAyABIAJBBGooAgAiAkhzGyADIAAgAkhzGwuRAQEDfyMAQRBrIgEkAAJAAkAgAARAIABBEGsiAiACKAIAQQFqIgM2AgAgA0UNASAAKAIADQIgAEF/NgIAIAEgAjYCDCABIAA2AgggASAAQRBqIgM2AgQgAxB8IABBADYCACACIAIoAgBBAWsiADYCACAARQRAIAFBDGoQwAELIAFBEGokAA8LEOMBCwALEOUBAAtuAQZ+IAAgA0L/////D4MiBSABQv////8PgyIGfiIHIAYgA0IgiCIGfiIIIAUgAUIgiCIJfnwiBUIghnwiCjcDACAAIAcgClatIAYgCX4gBSAIVK1CIIYgBUIgiIR8fCABIAR+IAIgA358fDcDCAuHAQICfwJ+IwBBIGsiAiQAAn8gACgCAEGAgICAeEcEQCABKAIAIAAoAgQgACgCCCABKAIEKAIMEQQADAELIAEoAgQhAyABKAIAIAAoAgwoAgAiACkCACEEIAApAgghBSACIAApAhA3AhggAiAFNwIQIAIgBDcCCCADIAJBCGoQWgsgAkEgaiQAC2oBAX8CfwJ/AkAgAygCBARAIAMoAggiBEUEQCACDQJBAAwECyADKAIAIAQgASACEI4BDAILIAINAEEADAILIAIgARDWAQsiAyABIAMbIQEgA0ULIQMgACACNgIIIAAgATYCBCAAIAM2AgALEgAjAEEwayIAJAAgAEEwaiQAC2sBAX8jAEEwayIDJAAgAyABNgIEIAMgADYCACADQQI2AgwgA0Hs2cAANgIIIANCAjcCFCADIAOtQoCAgICQAoQ3AyggAyADQQRqrUKAgICAkAKENwMgIAMgA0EgajYCECADQQhqIAIQzQEAC10BAn8CQCAAQQRrKAIAIgJBeHEiA0EEQQggAkEDcSICGyABak8EQCACQQAgAyABQSdqSxsNASAAEEAPC0GIz8AAQS5BuM/AABC9AQALQcjPwABBLkH4z8AAEL0BAAtjAgJ+AX8gAET////////fPyAApqAiAL0iAUI0iKdB/w9xIgNBsghNBHxCf0KAgICAgICAgIB/QoCAgICAgIB4IANB/wdrrYcgA0H/B0kbIgIgAkJ/hSABg1AbIAGDvwUgAAsLWgEDfyABQRhsIQICQCABQdWq1SpNBEAgAkUEQEEEIQNBACEBDAILQQQhBCACQQQQ1gEiAw0BCyAEIAJBqL/AABDYAQALIABBADYCCCAAIAM2AgQgACABNgIAC0wBAX8jAEEgayICJAAgAkEYaiABQRBqKQIANwMAIAJBEGogAUEIaikCADcDACACIAEpAgA3AwggAEHct8AAIAJBCGoQWiACQSBqJAALTAEBfyMAQSBrIgIkACACQRhqIAFBEGopAgA3AwAgAkEQaiABQQhqKQIANwMAIAIgASkCADcDCCAAQajQwAAgAkEIahBaIAJBIGokAAtZAQJ/IwBBEGsiASQAIAFBADoAD0EBQQEQ1gEiAkUEQEEBQQFBgN3AACgCACIAQRAgABsRAAAACyAAIAFBD2qtNwMAIAAgAq03AwggAkEBELEBIAFBEGokAAtIAQF/IAAoAgAgACgCCCIDayACSQRAIAAgAyACEIMBIAAoAgghAwsgAgRAIAAoAgQgA2ogASAC/AoAAAsgACACIANqNgIIQQALPwACQAJ/IAFBCU8EQCABIAAQbgwBCyAAEBILIgFFDQAgAUEEay0AAEEDcUUNACAARQ0AIAFBACAA/AsACyABC0gBAX8gACgCACAAKAIIIgNrIAJJBEAgACADIAIQkwEgACgCCCEDCyACBEAgACgCBCADaiABIAL8CgAACyAAIAIgA2o2AghBAAs6AQF/IwBBIGsiACQAIABBADYCGCAAQQE2AgwgAEHY0sAANgIIIABCBDcCECAAQQhqQeDSwAAQzQEAC1UBAn8gASgCBCECIAEoAgAhA0EIQQQQ1gEiAUUEQEEEQQhBgN3AACgCACIAQRAgABsRAAAACyABIAI2AgQgASADNgIAIABBjNHAADYCBCAAIAE2AgAL0AIAAkAgACACTQRAIAEgAksNASAAIAFNDQEjAEEwayICJAAgAiABNgIEIAIgADYCACACQQI2AgwgAkHY2MAANgIIIAJCAjcCFCACIAJBBGqtQoCAgICQAoQ3AyggAiACrUKAgICAkAKENwMgIAIgAkEgajYCECACQQhqIAMQzQEACyMAQTBrIgEkACABIAI2AgQgASAANgIAIAFBAjYCDCABQfzYwAA2AgggAUICNwIUIAEgAUEEaq1CgICAgJAChDcDKCABIAGtQoCAgICQAoQ3AyAgASABQSBqNgIQIAFBCGogAxDNAQALIwBBMGsiACQAIAAgAjYCBCAAIAE2AgAgAEECNgIMIABBpNjAADYCCCAAQgI3AhQgACAAQQRqrUKAgICAkAKENwMoIAAgAK1CgICAgJAChDcDICAAIABBIGo2AhAgAEEIaiADEM0BAAtCAQF/IwBBIGsiAyQAIANBADYCECADQQE2AgQgA0IENwIIIAMgATYCHCADIAA2AhggAyADQRhqNgIAIAMgAhDNAQALOAACQCACQYCAxABGDQAgACACIAEoAhARAgBFDQBBAQ8LIANFBEBBAA8LIAAgA0EAIAEoAgwRBAALNgEBfyAAKAIAIgBBEGoQpwECQCAAQX9GDQAgACAAKAIEQQFrIgE2AgQgAQ0AIABB0AAQsQELCzUBAX8gACgCACIAQSBqEE4CQCAAQX9GDQAgACAAKAIEQQFrIgE2AgQgAQ0AIABBsAIQsQELCzcBAX8jAEEgayIBJAAgAUEANgIYIAFBATYCDCABQYTUwAA2AgggAUIENwIQIAFBCGogABDNAQALOgEBfyMAQSBrIgAkACAAQQA2AhggAEEBNgIMIABB2NTAADYCCCAAQgQ3AhAgAEEIakHg1MAAEM0BAAs3AQF/IwBBIGsiASQAIAFBADYCGCABQQE2AgwgAUHo18AANgIIIAFCBDcCECABQQhqIAAQzQEACzcBAX8jAEEgayIBJAAgAUEANgIYIAFBATYCDCABQYzXwAA2AgggAUIENwIQIAFBCGogABDNAQALpAMBBn8jAEEQayIDJABB4NzAAC0AAEEDRwRAIANBAToADyADQQ9qIQAjAEEgayIBJAACQAJAAkACQAJAAkACQEHg3MAALQAAQQFrDgMCBAEAC0Hg3MAAQQI6AAAgAC0AACAAQQA6AABFDQIjAEEgayIAJAACQAJAQdzgwAAoAgBB/////wdxBEBB1ODAACgCAA0BC0HI4MAAKAIARQRAQdDgwAAoAgAhAkHQ4MAAQYCvwAA2AgBBzODAACgCACEEQczgwABBATYCAAJAIARFDQAgAigCACIFBEAgBCAFEQMACyACKAIEIgVFDQAgAigCCBogBCAFELEBCyAAQSBqJAAMAgsACyAAQQA2AhggAEEBNgIMIABB9NDAADYCCCAAQgQ3AhAgAEEIakH80MAAEM0BAAtB4NzAAEEDOgAACyABQSBqJAAMBAsgAUEANgIYIAFBATYCDCABQcSvwAA2AggMAgtBjLDAABDhAQALIAFBADYCGCABQQE2AgwgAUGEsMAANgIICyABQgQ3AhAgAUEIakGgnsAAEM0BAAsLIANBEGokAAsmAQF/QQEgAEEBcmdBH3MiAUEBdiABQQFxaiIBdCAAIAF2akEBdgsnACAAKAIAKAIAIgApAwAgAEEIaikDACABKAIAIAJBWGxqQShrEGgLJwAgACgCACgCACIAKQMAIABBCGopAwAgASgCACACQWhsakEYaxBoCycAIAAoAgAoAgAiACkDACAAQQhqKQMAIAEoAgAgAkFQbGpBMGsQYgspACAAKAIAKAIAIgApAwAgAEEIaikDACABKAIAIAJBoH9sakHgAGsQaAswAAJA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ACEGA0AgCiAGQQxsaiIEKAIEIQIgBCgCCCIBBEAgAiEAA0AgACgCACIFBEAgAEEEaigCACAFQQN0ELEBCyAAQQxqIQAgAUEBayIBDQALCyAEKAIAIgAEQCACIABBDGwQsQELIAZBAWoiBiANRw0ACyADKAKEAiIABEAgCiAAQQxsELEBCyADKALkASENIAMoAugBIgxFDQULQgAhLUIAIA0oAggiB0EDSQ0BGiANKAIEIQQLIAdBAWshAUIAISdBACECIAchBiAEIQBCACEpA0AgASAHTw0OIANBIGogBCABQQN0aiIBNAIEIiggAEEEajQCACImfSAoQj+HICZCP4d9ICYgKFatfSAANAIAIiogATQCACIofCImICYgKlStICpCP4cgKEI/h3x8EKwBIAMpAyAiJiAnfCInICZUrSADKQMoICl8fCEpIABBCGohACACIgFBAWohAiAGQQFrIgYNAAtCACAnfSAnIClCAFMiABshLUIAICkgJ0IAUq18fSApIAAbCyEoIC0gICkDAFQgKCAgKQMIIiZTICYgKFEbDQECQCAOLQCAAkUNACASQQxrKAIAIhBFDQAgIygCACIARQ0AIA9BNGsiHCgCACIEKAIEIQEgBCgCACECAkAgAEEDdCIIQQhGBEAgAiEKIAEhCQwBCyAEQQhqIQUCQCAAQQFxBEAgBSEAIAQhBSACIQogASEJDAELIAQoAgwiACABIAAgAUgbIQkgACABIAAgAUobIQEgBCgCCCIAIAIgACACSBshCiAAIAIgACACShshAiAEQRBqIQALIAhBEEYNACAEIAhqIQcDQCABIAUoAgwiBCABIAEgBEgbIAQgCUgiARsiBSAAQQxqKAIAIhMgBSAFIBNIGyATIAQgCSABGyIJSCIGGyEBIAIgACgCACIIIAIgAiAISBsgCCAKSCICGyIEIABBCGoiBSgCACILIAQgBCALSBsgCyAIIAogAhsiCEgiBBshAiATIAkgBhshCSALIAggBBshCiAAQRBqIgAgB0cNAAsLIA9B0ABrIRYgEkEQaygCACILIBBBDGxqIR0gD0EYayEgIA9BHGshFCAPQTxrIRkgD0FAaiETIAGsIAmsfSErIAKsIAqsfSEqIAtBDGohAQNAIAshACABIQsgACgCBCEEQgAhLUIAIScgACgCCCIHQQNPBEAgB0EBayEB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QShrKAIAGyIlQj+HQgGIICWFUw0ACyABIANqQShqCyIBICI3AwggASAjNwMAIAEgCCkDCDcDECABQRhqIA8pAwA3AwAgAUEgaiALKQMANwMACyAFQShqIQUiBEEoaiIBIAxHDQALCyANKAIgIghBKGwhBAJAAkAgCEGz5swZSw0AAkAgBEUEQEEIIQZBACEBDAELQQghCSAIIQEgBEEIENYBIgZFDQELIAJBADYCFCACIAY2AhAgAiABNgIMAkACQAJ+AkAgCgRAIANBGGooAgAiC0ECdCEFQQAhCSALQf////8DSw0EIAVB/P///wdLDQQgA0EUaigCACEMAkAgBUUEQEEEIQ9BACEEDAELQQQhCSALIQQgBUEEENYBIg9FDQULIAUEQCAPIAwgBfwKAAALIANBJGooAgAiDkECdCEQIA5B/////wNLDQMgEEH8////B0sNAyADQSBqKAIAIRUCQCAQRQRAQQQhDEEAIQUMAQtBBCETIA4hBSAQQQQQ1gEiDEUNBAsgEARAIAwgFSAQ/AoAAAsgAygCAA0BQgAMAgtBAEEAQdCewAAQsAEACyADKwMIISZCAQshIiABRQRAIAJBDGpB4J7AABChASACKAIQIQYLIAYgJjkDCCAGICI3AwAgBiAONgIkIAYgDDYCICAGIAU2AhwgBiALNgIYIAYgDzYCFCAGIAQ2AhAgAkEBNgIUIAhBAkkNAyACQeABaiEWQQEhBANAIA0pAxghI0EAIQlBACEGAkAgDSgCPCIIRQ0AIAhBAUYNACAjQuuH1oXoyKHk4QB9IiJCHoggIoVCucuT59Htkay/f34iIkIbiCAihULro8SZsbeS6JR/fiIiQiqIICJCC4iFukQAAAAAAACgPKIiKEQAAAAAAAAAAGQgKEQAAAAAAADwPyAIuCIpoyInY3ENACAIQQFrIQcgJyApICmjICcgJ6AiKqKgISZBASEGA0AgJyAoYyAmIChkcQ0BIAZBAWohBiAHuCErIAdBAWsiASEHICYiJyAqICsgKaOioCEmIAENAAtBACEGCyANICNCqvDT9K/uvLc8fCIiNwMYICJCHoggIoVCucuT59Htkay/f34iIkIbiCAihULro8SZsbeS6JR/fiIiQiqIICJCC4iFukQAAAAAAACgPKIhKSAGQQFqIQVEAAAAAAAA8D8gCCAIQQFLayILuCIqoyImICagIStEAAAAAAAAAAAhKEEAIQFBACEHA0AgJiEnIAcgCCAHIAhLGyEDAkADQCADIAdGBEAgASEDDAILIAUgB0EBaiIHRg0ACyAHQQFrIQMgKCApYyAnIClkcQ0AIAEgAyAJGyEBICcgKyALIAlruCAqo6KgISYgCUEBaiEJICchKAwBCwsCQAJAAkACQAJAAkACQAJAIAYgCEkEQCANKAI4IgsgBkEobGoiBkEYaigCACIOQQJ0IRFBACEJAkACQCAOQf////8DSw0AIBFB/P///wdLDQAgBkEUaigCACEBAkAgEUUEQEEEIQxBACEQDAELQQQhCSAOIRAgEUEEENYBIgxFDQELIBFFIgdFBEAgDCABIBH8CgAACyAGQSRqKAIAIgFBAnQhCUEAIQUgAUH/////A0sNASAJQfz///8HSw0BIAZBIGooAgAhDwJAIAlFBEBBBCEYQQAhFQwBC0EEIQUgASEVIAlBBBDWASIYRQ0CCyAJRSIeRQRAIBggDyAJ/AoAAAtCACEiIAYoAgAEQEIBISIgBisDCCEmCyACIAE2AjwgAiAYNgI4IAIgFTYCNCACIA42AjAgAiAMNgIsIAIgEDYCKCACICY5AyAgAiAiNwMYIAMgCE8NBSALIANBKGxqIgVBGGooAgAiCEECdCEDQQAhDyAIQf////8DSw0DIANB/P///wdLDQMgBUEUaigCACEGAkAgA0UEQEEEIRlBACETDAELQQQhDyAIIRMgA0EEENYBIhlFDQQLIANFIh9FBEAgGSAGIAP8CgAACyAFQSRqKAIAIgtBAnQhFEEAIQYgC0H/////A0sNBCAUQfz///8HSw0EIAVBIGooAgAhCgJAIBRFBEBBBCEaQQAhDwwBC0EEIQYgCyEPIBRBBBDWASIaRQ0FCyAURSIgRQRAIBogCiAU/AoAAAtCACEiIAUoAgAEQEIBISIgBSsDCCEmCyACIAs2AmQgAiAaNgJgIAIgDzYCXCACIAg2AlggAiAZNgJUIAIgEzYCUCACICY5A0ggAiAiNwNAIAIgDjYCiAICQCAOQQFNBEACfyAORQRAQQQhCkEADAELIBFBBBDWASIKRQ0JQQELISEgB0UEQCAKIAwgEfwKAAALAkAgCUUEQEEEIQdBACERDAELIAEhESAJQQQQ1gEiB0UNCgsgHkUEQCAHIBggCfwKAAALAkAgA0UEQEEEIQlBACEFDAELIAghBSADQQQQ1gEiCUUNCwsgH0UEQCAJIBkgA/wKAAALAkAgFEUEQEEEIQNBACEGDAELIAshBiAUQQQQ1gEiA0UNDAsgIEUEQCADIBogFPwKAAALIAIgCzYChAIgAiADNgKAAiACIAY2AvwBIAIgCDYC+AEgAiAJNgL0ASACIAU2AvABIAJCADcD4AEgAiABNgLcASACIAc2AtgBIAIgETYC1AEgAiAONgLQASACIAo2AswBIAIgITYCyAEgAkIANwO4AQwBCyANICNCwZeCkbja5KwlfSIiNwMYIAJEzczMzMzM7D9EmpmZmZmZuT8gIkIeiCAihUK5y5Pn0e2RrL9/fiIiQhuIICKFQuujxJmxt5LolH9+IiJCKoggIkILiIW6RAAAAAAAAKA8oiInICdEmpmZmZmZuT9jGyInICdEzczMzMzM7D9kGyAOQQFruKIQsgH8AzYCjAIgDkH/////A2oiBUEDcSEBIAwoAgAhB0EAIQYgBUH/////A3FBAWtBA08EQCAMQRBqIQMgBUH8////A3EhBQNAIAcgA0EMaygCACIIIAcgCEobIgggA0EIaygCACILIAggC0obIgggA0EEaygCACILIAggC0obIgggAygCACILIAggC0obIQcgA0EQaiEDIAUgBkEEaiIGRw0ACwsgAQRAIAwgBkECdGpBBGohAwNAIAcgAygCACIFIAUgB0gbIQcgA0EEaiEDIAFBAWsiAQ0ACwsgAiAHQQFqNgJoIAIgAkGIAmo2ApgBIAIgAkHoAGo2ApQBIAIgAkGMAmo2ApABIAJBuAFqIAJBkAFqIgEgAkEYaiIFIAJBQGsiAxBEIBYgASADIAUQRAsgAkGIAWogAkHYAWoiBSkDADcDACACQYABaiACQdABaiIDKQMANwMAIAJB+ABqIAJByAFqIgYpAwA3AwAgAkHwAGogAkHAAWoiCCkDADcDACACIAIpA7gBNwNoIAJBsAFqIBZBIGopAwA3AwAgAkGoAWogFkEYaikDADcDACACQaABaiAWQRBqKQMANwMAIAJBmAFqIBZBCGopAwA3AwAgAiAWKQMANwOQASACQbgBaiANIAJB6ABqEFwgAigCDCAERgRAIAJBDGpBkJ/AABChAQsgAigCECILIARBKGxqIgEgAikDuAE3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AAsQ5QEAC0EEIARB8LbAABDYAQALIBcoAgAgFygCBCAXQRBqJAALLQACQCADaUEBRiABQYCAgIB4IANrTXEEQCAAIAEgAyACEI4BIgANAQsACyAACyYBAX8CQCAAKAIAIgFBgICAgHhGDQAgAUUNACAAKAIEIAEQsQELCxUAIAFBCU8EQCABIAAQbg8LIAAQEgsYAQF/IAAoAgAiAQRAIAAoAgQgARCxAQsLUQAgAARAIAAgAUGA3cAAKAIAIgBBECAAGxEAAAALIwBBIGsiACQAIABBADYCGCAAQQE2AgwgAEGE08AANgIIIABCBDcCECAAQQhqIAIQzQEACx8AIABBCGpBkNDAACkCADcCACAAQYjQwAApAgA3AgALHwAgAEEIakGg0MAAKQIANwIAIABBmNDAACkCADcCAAsfACAAQQhqQcTRwAApAgA3AgAgAEG80cAAKQIANwIACw4AIAEEQCAAIAEQsQELCxQAIAAoAgAgASAAKAIEKAIMEQIACxwAIAEoAgAgACgCACAAKAIEIAEoAgQoAgwRBAALEAAgASAAKAIAIAAoAgQQUgsTACAAQazSwAA2AgQgACABNgIACw8AQYzZwABBKyAAEL0BAAsZACABKAIAQcy4wABBBSABKAIEKAIMEQQACw0AQbjNwABBGxDkAQALCQAgACABEAMACw4AQdPNwABBzwAQ5AEACwwAIAAgASkCADcDAAsNACABQdTWwABBGBBSCwkAIABBADYCAAtNAQF/IwBBMGsiASQAIAFBATYCDCABQbjWwAA2AgggAUIBNwIUIAEgAUEvaq1CgICAgLAEhDcDICABIAFBIGo2AhAgAUEIaiAAEM0BAAvhCwMHfwF+AW8CQCMAQTBrIgIkACACQQA2AhwgAkKAgICAEDcCFCACQdy3wAA2AiQgAkKggICADjcCKCACIAJBFGo2AiAjAEFAaiIDJABBASEEAkAgAkEgaiIGIgAoAgBBhNLAAEEMIAAoAgQoAgwRBAANACAGKAIEIQUgBigCACADIAEoAggiACkCADcCACADIABBDGqtQoCAgICQAoQ3AxggAyAAQQhqrUKAgICAkAKENwMQIAMgA61CgICAgIADhDcDCCADQgM3AiwgA0EDNgIkIANBlNLAADYCICADIANBCGo2AiggBSADQSBqIgcQWg0AIAcgASgCACIFIAEoAgQoAgwiAREAACAFIQACQCADKQMgQu26rbbNhdT14wCFIAMpAyhC+IKZvZXuxsW5f4WEQgBSBH8gByAAIAERAAAgAykDIEK+zOGJqNLI+P4AhSADKQMoQo/lpLjelcCn5wCFhEIAUg0BIABBBGohAEEIBUEECyAFaigCACEBIAAoAgAhACAGKAIAQZDSwABBAiAGKAIEKAIMEQQADQEgBigCACAAIAEgBigCBCgCDBEEAA0BC0EAIQQLIANBQGskAAJAIARFBEAgAkEQaiACQRxqKAIAIgA2AgAgAiACKQIUIgk3AwggCaciBiAAa0EJTQRAIAJBCGogAEEKEJMBIAIoAgghBiACKAIQIQALIAIoAgwiAyAAaiIBQdC3wAApAAA3AAAgAUEIakHYt8AALwAAOwAAIAIgAEEKaiIANgIQEAAhCgJ/IwBBIGsiBSQAAkBB7NzAACgCAEUEQEHs3MAAQX82AgACfwJAAkACQEH43MAAKAIAIgFB9NzAACgCACIERgRAIAFB8NzAACgCACIERw0B0G9BgAEgASABQYABTRsiB/wPASIEQX9HDQIMBgsgASAETw0FQdjcwAAoAgAgAUECdGooAgAhBEEADAMLIAEgBE8NBEHY3MAAKAIAIQQMAQsCQEH83MAAKAIAIghFBEBB/NzAACAENgIADAELIAEgCGogBEcNBAsgASAHaiIHQf////8BSw0DIAUgAQR/IAUgAUECdDYCHCAFQdjcwAAoAgA2AhRBBAVBAAs2AhggBUEIakEEIAdBAnQgBUEUahCuASAFKAIIQQFGDQNB2NzAACAFKAIMIgQ2AgBB8NzAACAHNgIACyAEIAFBAnRqIAFBAWoiBDYCAEH03MAAIAQ2AgBB7NzAACgCAEEBagshB0H43MAAIAQ2AgBB7NzAACAHNgIAQfzcwAAoAgAhBCAFQSBqJAAgASAEagwCC0GkzsAAEOkBAAsACyIFIAomASACQSBqIAUlARABIAIoAiAhBCACKAIkIgEgBiAAa0sEQCACQQhqIAAgARCTASACKAIIIQYgAigCDCEDIAIoAhAhAAsgAQRAIAAgA2ogBCAB/AoAAAsgAiAAIAFqIgA2AhAgBiAAa0EBTQRAIAJBCGogAEECEJMBIAIoAgwhAyACKAIQIQALIAAgA2pBihQ7AAAgAiAAQQJqIgA2AhAgACACKAIIIgZJBEAgAyAGQQEgABCOASIDRQ0CCyADIAAQAiABBEAgBCABELEBCyAFQYQBTyIABEACQAJAAkAgAARAIAXQbyYBQezcwAAoAgANAkHs3MAAQX82AgAgBUH83MAAKAIAIgBJDQEgBSAAayIAQfTcwAAoAgBPDQFB2NzAACgCACAAQQJ0akH43MAAKAIANgIAQfjcwAAgADYCAEHs3MAAQezcwAAoAgBBAWo2AgALDAILAAtBtM7AABDpAQALCyACQTBqJAAMAgsjAEFAaiIAJAAgAEE3NgIMIABBhLjAADYCCCAAQfS3wAA2AhQgACACQQhqNgIQIABBAjYCHCAAQcTWwAA2AhggAEICNwIkIAAgAEEQaq1CgICAgMAEhDcDOCAAIABBCGqtQoCAgIDQBIQ3AzAgACAAQTBqNgIgIABBGGpBvLjAABDNAQALQQEgAEHAt8AAENgBAAsLC8pcCQBBgIDAAAuDHi9ob21lL2FsZXgvLmNhcmdvL3JlZ2lzdHJ5L3NyYy9pbmRleC5jcmF0ZXMuaW8tMTk0OWNmOGM2YjViNTU3Zi9pX292ZXJsYXktMS4xMC4wL3NyYy9jb3JlL292ZXJsYXkucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL3NwbGl0L3NwYWNlX2xheW91dC5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9vdmVybGF5LTEuMTAuMC9zcmMvc3BsaXQvZ3JpZF9sYXlvdXQucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL3NwbGl0L3NvbHZlcl9saXN0LnJzAC9ob21lL2FsZXgvLmNhcmdvL3JlZ2lzdHJ5L3NyYy9pbmRleC5jcmF0ZXMuaW8tMTk0OWNmOGM2YjViNTU3Zi9pX292ZXJsYXktMS4xMC4wL3NyYy9maWxsL3NvbHZlcl9saXN0LnJzAC9ob21lL2FsZXgvLmNhcmdvL3JlZ2lzdHJ5L3NyYy9pbmRleC5jcmF0ZXMuaW8tMTk0OWNmOGM2YjViNTU3Zi9pX292ZXJsYXktMS4xMC4wL3NyYy9iaW5kL3NjYW5fbGlzdC5ycwBsaWJyYXJ5L2NvcmUvc3JjL3NsaWNlL3NvcnQvc2hhcmVkL3NtYWxsc29ydC5ycwAvYnVpbGQvcnVzdGMtMS45MS4xLXNyYy9saWJyYXJ5L2NvcmUvc3JjL3NsaWNlL3NvcnQvc3RhYmxlL3F1aWNrc29ydC5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9rZXlfc29ydC0wLjIuMC9zcmMva2V5X3NvcnQucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL2JpbmQvc2VnbWVudC5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9vdmVybGF5LTEuMTAuMC9zcmMvc3BsaXQvc29sdmVyX2ZyYWdtZW50LnJzAHNyYy9wbGFjZW1lbnQucnMAc3JjL29mZnNldC5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9vdmVybGF5LTEuMTAuMC9zcmMvY29yZS9leHRyYWN0LnJzAC9ob21lL2FsZXgvLmNhcmdvL3JlZ2lzdHJ5L3NyYy9pbmRleC5jcmF0ZXMuaW8tMTk0OWNmOGM2YjViNTU3Zi93YXNtLWJpbmRnZW4tMC4yLjEwOC9zcmMvY29udmVydC9zbGljZXMucnMAL2J1aWxkL3J1c3RjLTEuOTEuMS1zcmMvbGlicmFyeS9jb3JlL3NyYy9pdGVyL3RyYWl0cy9pdGVyYXRvci5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9vdmVybGF5LTEuMTAuMC9zcmMvc3BsaXQvY3Jvc3Nfc29sdmVyLnJzAC9ob21lL2FsZXgvLmNhcmdvL3JlZ2lzdHJ5L3NyYy9pbmRleC5jcmF0ZXMuaW8tMTk0OWNmOGM2YjViNTU3Zi9pX292ZXJsYXktMS4xMC4wL3NyYy9zcGxpdC9zb2x2ZXIucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL2JpbmQvc29sdmVyLnJzAHNyYy9uZnAucnMAc3JjL2dlb20ucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL2NvcmUvbGluay5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9zaGFwZS0xLjYuMC9zcmMvaW50L3BhdGgucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL2NvcmUvZ3JhcGgucnMAL2J1aWxkL3J1c3RjLTEuOTEuMS1zcmMvbGlicmFyeS9hbGxvYy9zcmMvc3RyaW5nLnJzAGxpYnJhcnkvc3RkL3NyYy9wYW5pY2tpbmcucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL3dhc20tYmluZGdlbi0wLjIuMTA4L3NyYy9leHRlcm5yZWYucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfdHJlZS0wLjguMy9zcmMvc3RvcmUucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfc2hhcGUtMS42LjAvc3JjL2ludC9zaW1wbGUucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL3NlZ20vbWVyZ2UucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL3NwbGl0L3NlZ21lbnRfdHJlZS5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9vdmVybGF5LTEuMTAuMC9zcmMvc3BsaXQvc29sdmVyX3RyZWUucnMAL2hvbWUvYWxleC8uY2FyZ28vcmVnaXN0cnkvc3JjL2luZGV4LmNyYXRlcy5pby0xOTQ5Y2Y4YzZiNWI1NTdmL2lfb3ZlcmxheS0xLjEwLjAvc3JjL2ZpbGwvc29sdmVyX3RyZWUucnMAL2J1aWxkL3J1c3RjLTEuOTEuMS1zcmMvbGlicmFyeS9zdGQvc3JjL3N5bmMvcG9pc29uL29uY2UucnMAL2J1aWxkL3J1c3RjLTEuOTEuMS1zcmMvbGlicmFyeS9hbGxvYy9zcmMvc2xpY2UucnMAL2J1aWxkL3J1c3RjLTEuOTEuMS1zcmMvdmVuZG9yL2hhc2hicm93bi0wLjE1LjUvc3JjL3Jhdy9tb2QucnMAL2J1aWxkL3J1c3RjLTEuOTEuMS1zcmMvbGlicmFyeS9hbGxvYy9zcmMvcmF3X3ZlYy9tb2QucnMAL2J1aWxkL3J1c3RjLTEuOTEuMS1zcmMvbGlicmFyeS9hbGxvYy9zcmMvdmVjL21vZC5ycwAvaG9tZS9hbGV4Ly5jYXJnby9yZWdpc3RyeS9zcmMvaW5kZXguY3JhdGVzLmlvLTE5NDljZjhjNmI1YjU1N2YvaV9vdmVybGF5LTEuMTAuMC9zcmMvc2VnbS9idWlsZC5ycwAvYnVpbGQvcnVzdGMtMS45MS4xLXNyYy92ZW5kb3IvZGxtYWxsb2MtMC4yLjEwL3NyYy9kbG1hbGxvYy5ycwBsaWJyYXJ5L3N0ZC9zcmMvYWxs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");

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
    parser_default.config({ tolerance: this.configData.curveTolerance });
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
    const cleanedBin = this.cleanPolygon(binPoly);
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
    for (let i = 0; i < nodes.length; i++) {
      let poly = parser_default.polygonify(nodes[i]);
      poly = this.cleanPolygon(poly);
      if (poly && poly.length > 2 && Math.abs(geometry_default.polygonArea(poly)) > this.configData.curveTolerance * this.configData.curveTolerance) {
        poly.source = i;
        polygons.push(poly);
      }
    }
    toTree(polygons);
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
  cleanPolygon(polygon) {
    const flat = getNestWasm().clean_polygon_wasm(
      this.flattenPolygon(polygon),
      this.configData.curveTolerance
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
