/* tslint:disable */
/* eslint-disable */

export class CompressResult {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    readonly bytes: Uint8Array;
    readonly height: number;
    readonly hit: boolean;
    readonly quality: number;
    readonly width: number;
}

/**
 * A decoded, upright picture held in WebAssembly memory. Call `free()` when
 * done; large photos take hundreds of megabytes.
 */
export class Picture {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The best-quality JPEG that fits in `target_bytes`, shrinking the
     * picture only if it must. `max_dimension` caps the long side first
     * (0 = no cap).
     */
    compressJpeg(target_bytes: number, max_dimension: number): CompressResult;
    /**
     * Reads JPG, PNG, GIF, TIFF, WebP, BMP or ICO bytes and applies the EXIF
     * rotation.
     */
    static decode(bytes: Uint8Array | number[]): Picture;
    encodeGif(): Uint8Array;
    encodeJpeg(quality: number): Uint8Array;
    encodePng(): Uint8Array;
    encodeTiff(): Uint8Array;
    /**
     * Wraps pixels another decoder produced (HEIC via libheif, AVIF and SVG
     * via the browser).
     */
    static fromRgba(width: number, height: number, rgba: Uint8Array | number[]): Picture;
    /**
     * `fit` is fill, inside, cover or contain. Pass 0 for a side to keep
     * proportions from the other.
     */
    resize(width: number, height: number, fit: string): Picture;
    /**
     * A copy of the RGBA pixels, for encoders that live in JavaScript.
     */
    rgba(): Uint8Array;
    readonly height: number;
    readonly opaque: boolean;
    readonly width: number;
}

export function start(): void;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_compressresult_free: (a: number, b: number) => void;
    readonly __wbg_picture_free: (a: number, b: number) => void;
    readonly compressresult_bytes: (a: number, b: number) => void;
    readonly compressresult_height: (a: number) => number;
    readonly compressresult_hit: (a: number) => number;
    readonly compressresult_quality: (a: number) => number;
    readonly compressresult_width: (a: number) => number;
    readonly picture_compressJpeg: (a: number, b: number, c: number, d: number) => void;
    readonly picture_decode: (a: number, b: number, c: number) => void;
    readonly picture_encodeGif: (a: number, b: number) => void;
    readonly picture_encodeJpeg: (a: number, b: number, c: number) => void;
    readonly picture_encodePng: (a: number, b: number) => void;
    readonly picture_encodeTiff: (a: number, b: number) => void;
    readonly picture_fromRgba: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly picture_height: (a: number) => number;
    readonly picture_opaque: (a: number) => number;
    readonly picture_resize: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly picture_rgba: (a: number, b: number) => void;
    readonly picture_width: (a: number) => number;
    readonly start: () => void;
    readonly __wbindgen_export: (a: number, b: number, c: number) => void;
    readonly __wbindgen_export2: (a: number, b: number) => number;
    readonly __wbindgen_export3: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_export4: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
