import Matrix from './matrix.js';
import { Point } from '../types.js';
declare class SvgParser {
    private svg;
    private svgRoot;
    private allowedElements;
    private conf;
    constructor();
    config(config: {
        tolerance: number;
    }): void;
    load(svgString: string): SVGSVGElement;
    cleanInput(): SVGSVGElement;
    getStyle(): Element | false;
    transformParse(transformString: string): Matrix;
    applyTransform(element: Element, globalTransform?: string): void;
    flatten(element: Element): void;
    filter(whitelist: string[], element?: Element): void;
    splitPath(path: Element): Element[] | false;
    recurse(element: Element, func: (el: Element) => void): void;
    polygonify(element: Element): Point[];
}
declare const _default: SvgParser;
export default _default;
