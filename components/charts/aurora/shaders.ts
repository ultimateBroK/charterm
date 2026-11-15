/**
 * WebGL2 Shaders for Aurora Charting Engine.
 * Features:
 * - Instanced candle rendering (1 draw call for 100,000+ candles)
 * - Signed Distance Field (SDF) rounded box body
 * - Anti-aliased sub-pixel wicks
 * - Smooth corner rounding
 * - Pure uniform transforms during pan/zoom (zero VBO upload on panning)
 */

export const CANDLE_VERTEX_SHADER = `#version 300 es
precision highp float;

// Per-vertex quad geometry: [-1, 1] x [-1, 1]
layout(location = 0) in vec2 aQuad;

// Per-instance candle attributes (stride: 8 floats = 32 bytes)
layout(location = 1) in float aIndex;
layout(location = 2) in float aTime;
layout(location = 3) in float aOpen;
layout(location = 4) in float aHigh;
layout(location = 5) in float aLow;
layout(location = 6) in float aClose;
layout(location = 7) in float aVolume;
layout(location = 8) in float aIsUp;

// Uniforms
uniform vec2 uIndexRange;     // (fromIndex, toIndex)
uniform vec2 uPriceRange;     // (minPrice, maxPrice)
uniform vec2 uScreenSize;     // (plotWidth, plotHeight) in CSS px
uniform float uCandleWidth;   // candle body width in CSS px
uniform float uWickWidth;     // wick width in CSS px (e.g. 1.0 or 1.5)
uniform float uCornerRadius;  // SDF corner radius
uniform float uDpr;           // device pixel ratio
uniform float uInstanceOffset; // starting instance offset for frustum culling
uniform float uInvertScale;   // 1.0 = inverted Y axis, 0.0 = normal
uniform float uIsLog;         // 1.0 = logarithmic price scale, 0.0 = linear

// Varyings to Fragment Shader
out vec2 vPosRelBody;         // Fragment pos in CSS px relative to body center
out vec2 vBodyHalfSize;       // Body half width & height in CSS px
out vec2 vPosRelWick;         // Fragment pos in CSS px relative to wick center
out vec2 vWickHalfSize;       // Wick half width & height in CSS px
out float vIsUp;              // 1.0 for bull, 0.0 for bear
out float vRadius;

float mapPriceToY(float price, vec2 pRange, float screenH, float isLog, float invertScale) {
    float norm;
    if (isLog > 0.5 && price > 0.0 && pRange.x > 0.0 && pRange.y > 0.0) {
        float lMin = log(pRange.x);
        float lMax = log(pRange.y);
        float lSpan = max(1e-6, lMax - lMin);
        norm = (log(price) - lMin) / lSpan;
    } else {
        float priceSpan = pRange.y - pRange.x;
        if (priceSpan <= 0.0) priceSpan = 1.0;
        norm = (price - pRange.x) / priceSpan;
    }
    float ratio = invertScale > 0.5 ? norm : (1.0 - norm);
    return ratio * screenH;
}

void main() {
    float indexSpan = uIndexRange.y - uIndexRange.x;
    if (indexSpan <= 0.0) indexSpan = 1.0;

    // Screen pixel coordinates (0 = left, uScreenSize.x = right)
    float centerX = ((aIndex - uIndexRange.x) / indexSpan) * uScreenSize.x;

    // Y coordinates (0 = top, uScreenSize.y = bottom)
    float yHigh = mapPriceToY(aHigh, uPriceRange, uScreenSize.y, uIsLog, uInvertScale);
    float yLow = mapPriceToY(aLow, uPriceRange, uScreenSize.y, uIsLog, uInvertScale);
    float yOpen = mapPriceToY(aOpen, uPriceRange, uScreenSize.y, uIsLog, uInvertScale);
    float yClose = mapPriceToY(aClose, uPriceRange, uScreenSize.y, uIsLog, uInvertScale);

    float yBodyTop = min(yOpen, yClose);
    float yBodyBottom = max(yOpen, yClose);

    // Enforce minimum 1.5px visible body for doji candles
    if (yBodyBottom - yBodyTop < 1.5) {
        float mid = (yBodyTop + yBodyBottom) * 0.5;
        yBodyTop = mid - 0.75;
        yBodyBottom = mid + 0.75;
    }

    vec2 bodyCenter = vec2(centerX, (yBodyTop + yBodyBottom) * 0.5);
    vec2 bodyHalf = vec2(max(1.0, uCandleWidth * 0.5), (yBodyBottom - yBodyTop) * 0.5);

    vec2 wickCenter = vec2(centerX, (yHigh + yLow) * 0.5);
    vec2 wickHalf = vec2(max(0.5, uWickWidth * 0.5), max(0.5, abs(yLow - yHigh) * 0.5));

    // Bounding box of instance in CSS px (covering both wick and body with 2px AA margin)
    float minX = centerX - max(bodyHalf.x, wickHalf.x) - 2.0;
    float maxX = centerX + max(bodyHalf.x, wickHalf.x) + 2.0;
    float minY = min(min(yHigh, yLow), yBodyTop) - 2.0;
    float maxY = max(max(yHigh, yLow), yBodyBottom) + 2.0;

    // Map aQuad [-1, 1] to bounding box
    float pxX = mix(minX, maxX, (aQuad.x + 1.0) * 0.5);
    float pxY = mix(minY, maxY, (aQuad.y + 1.0) * 0.5);

    vPosRelBody = vec2(pxX - bodyCenter.x, pxY - bodyCenter.y);
    vBodyHalfSize = bodyHalf;

    vPosRelWick = vec2(pxX - wickCenter.x, pxY - wickCenter.y);
    vWickHalfSize = wickHalf;

    vIsUp = aIsUp;
    vRadius = min(uCornerRadius, min(bodyHalf.x, bodyHalf.y));

    // Convert pixel coordinate to WebGL NDC [-1, 1]
    float ndcX = (pxX / uScreenSize.x) * 2.0 - 1.0;
    float ndcY = 1.0 - (pxY / uScreenSize.y) * 2.0;

    gl_Position = vec4(ndcX, ndcY, 0.0, 1.0);
}
`;

export const CANDLE_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vPosRelBody;
in vec2 vBodyHalfSize;
in vec2 vPosRelWick;
in vec2 vWickHalfSize;
in float vIsUp;
in float vRadius;

uniform vec4 uBullColor;
uniform vec4 uBearColor;
uniform vec4 uBullWickColor;
uniform vec4 uBearWickColor;
uniform vec4 uBorderColor;
uniform float uBorderWidth;

out vec4 fragColor;

// Signed distance to rounded rectangle
float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Signed distance to sharp rectangle (wick)
float sdBox(vec2 p, vec2 b) {
    vec2 d = abs(p) - b;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

void main() {
    float dBody = sdRoundedBox(vPosRelBody, vBodyHalfSize, vRadius);
    float dWick = sdBox(vPosRelWick, vWickHalfSize);

    // Sub-pixel smooth antialiasing with smoothstep (0.75px transition)
    float aa = 0.75;
    float alphaBody = 1.0 - smoothstep(-aa, aa, dBody);
    float alphaWick = 1.0 - smoothstep(-aa, aa, dWick);

    if (alphaBody <= 0.001 && alphaWick <= 0.001) {
        discard;
    }

    vec4 bodyColor = vIsUp > 0.5 ? uBullColor : uBearColor;
    vec4 wickColor = vIsUp > 0.5 ? uBullWickColor : uBearWickColor;

    // Optional border shading inside body
    if (uBorderWidth > 0.1) {
        float dBorder = abs(dBody + uBorderWidth * 0.5) - uBorderWidth * 0.5;
        float borderAlpha = 1.0 - smoothstep(-aa, aa, dBorder);
        bodyColor = mix(bodyColor, uBorderColor, borderAlpha * 0.6);
    }

    // Exact Porter-Duff Over composite for un-premultiplied colors
    float aB = bodyColor.a * alphaBody;
    float aW = wickColor.a * alphaWick;
    float outA = aB + aW * (1.0 - aB);

    if (outA <= 0.001) {
        discard;
    }

    vec3 outRgb = (bodyColor.rgb * aB + wickColor.rgb * aW * (1.0 - aB)) / outA;
    fragColor = vec4(outRgb, outA);
}
`;
