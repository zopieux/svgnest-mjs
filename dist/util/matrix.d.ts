export type MatrixArray = [number, number, number, number, number, number];
declare class Matrix {
    private queue;
    private cache;
    constructor();
    private combine;
    isIdentity(): boolean;
    matrix(m: MatrixArray): this;
    translate(tx: number, ty: number): this;
    scale(sx: number, sy: number): this;
    rotate(angle: number, rx: number, ry: number): this;
    skewX(angle: number): this;
    skewY(angle: number): this;
    toArray(): MatrixArray;
    calc(x: number, y: number, isRelative?: boolean): [number, number];
}
export { Matrix };
export default Matrix;
