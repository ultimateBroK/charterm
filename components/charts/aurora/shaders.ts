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
uniform vec2 uViewportSize;   // (widthPx, heightPx) in framebuffer physical px
uniform float uCandleWidth;   // candle body width in CSS px
uniform float uWickWidth;     // wick width in CSS px (e.g. 1.0 or 1.5)
uniform float uCornerRadius;  // SDF corner radius in CSS px
uniform float uDpr;           // device pixel ratio
uniform float uInstanceOffset; // starting instance offset for frustum culling
uniform float uInvertScale;   // 1.0 = inverted Y axis, 0.0 = normal
uniform float uIsLog;         // 1.0 = logarithmic price scale, 0.0 = linear
uniform float uLastIndex;     // index of the live forming candle (or -1.0)

// Varyings to Fragment Shader (in framebuffer physical px)
out vec2 vPosRelBody;         // Fragment pos in physical px relative to body center
out vec2 vBodyHalfSize;       // Body half width & height in physical px
out vec2 vPosRelWick;         // Fragment pos in physical px relative to wick center
out vec2 vWickHalfSize;       // Wick half width & height in physical px
out float vIsUp;              // 1.0 for bull, 0.0 for bear
out float vRadius;            // Corner radius in physical px
out float vIsLast;            // 1.0 for live forming candle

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

    // Exact framebuffer physical pixel dimensions
    vec2 vpSize = uViewportSize.x > 0.0 ? uViewportSize : (uScreenSize * max(1.0, uDpr));
    float effDprX = vpSize.x / max(1.0, uScreenSize.x);

    // Quantize wick width in physical px (min 1px)
    float wickPx = max(1.0, floor(uWickWidth * effDprX + 0.5));
    float wickParity = mod(wickPx, 2.0); // 1.0 = odd, 0.0 = even

    // Quantize body width in physical px and match wick parity so wick is always dead-center
    float spacingPx = vpSize.x / indexSpan;
    float rawBodyPx = uCandleWidth * effDprX;
    float bodyPx;
    if (rawBodyPx < 1.5 && wickPx <= 1.0) {
        bodyPx = 1.0;
    } else if (wickParity > 0.5) {
        bodyPx = max(1.0, 2.0 * floor(rawBodyPx * 0.5) + 1.0);
    } else {
        bodyPx = max(2.0, 2.0 * floor(rawBodyPx * 0.5 + 0.5));
    }

    // Preserve at least a 0.5px gap between adjacent bodies when bar spacing >= 3px
    if (spacingPx >= 3.0 && bodyPx >= spacingPx - 0.5) {
        float reduced = bodyPx - 2.0;
        if (reduced >= wickPx) {
            bodyPx = reduced;
        }
    }

    // Snap centerX in physical px to match wick/body parity:
    // odd width -> pixel center (k + 0.5); even width -> pixel boundary (k)
    float rawCenterX = ((aIndex - uIndexRange.x) / indexSpan) * vpSize.x;
    float centerX = wickParity > 0.5
        ? (floor(rawCenterX) + 0.5)
        : floor(rawCenterX + 0.5);

    // Y coordinates in physical px (0 = top, vpSize.y = bottom)
    float rawYHigh = mapPriceToY(aHigh, uPriceRange, vpSize.y, uIsLog, uInvertScale);
    float rawYLow = mapPriceToY(aLow, uPriceRange, vpSize.y, uIsLog, uInvertScale);
    float rawYOpen = mapPriceToY(aOpen, uPriceRange, vpSize.y, uIsLog, uInvertScale);
    float rawYClose = mapPriceToY(aClose, uPriceRange, vpSize.y, uIsLog, uInvertScale);

    float rawBodyTop = min(rawYOpen, rawYClose);
    float rawBodyBottom = max(rawYOpen, rawYClose);

    float yBodyTop = floor(rawBodyTop + 0.5);
    float yBodyBottom = floor(rawBodyBottom + 0.5);

    // Enforce crisp minimum visible body height for doji candles
    float effDprY = vpSize.y / max(1.0, uScreenSize.y);
    float minBodyPx = max(1.0, floor(effDprY + 0.5));
    if (yBodyBottom - yBodyTop < minBodyPx) {
        float midPx = (rawBodyTop + rawBodyBottom) * 0.5;
        if (mod(minBodyPx, 2.0) > 0.5) {
            float topPx = floor(midPx);
            yBodyTop = topPx;
            yBodyBottom = topPx + minBodyPx;
        } else {
            float edgePx = floor(midPx + 0.5);
            yBodyTop = edgePx - minBodyPx * 0.5;
            yBodyBottom = edgePx + minBodyPx * 0.5;
        }
    }

    float topWickRaw = min(rawYHigh, rawYLow);
    float botWickRaw = max(rawYHigh, rawYLow);
    float yHigh = floor(topWickRaw + 0.5);
    float yLow = floor(botWickRaw + 0.5);
    if (topWickRaw >= rawBodyTop - 1e-3) {
        yHigh = yBodyTop;
    }
    if (botWickRaw <= rawBodyBottom + 1e-3) {
        yLow = yBodyBottom;
    }
    if (yLow - yHigh < 1.0) {
        yLow = yHigh + 1.0;
    }

    vec2 bodyCenter = vec2(centerX, (yBodyTop + yBodyBottom) * 0.5);
    vec2 bodyHalf = vec2(bodyPx * 0.5, (yBodyBottom - yBodyTop) * 0.5);

    vec2 wickCenter = vec2(centerX, (yHigh + yLow) * 0.5);
    vec2 wickHalf = vec2(wickPx * 0.5, max(0.5, (yLow - yHigh) * 0.5));

    // Bounding box of instance in physical px (tighter AA margin when zoomed out to cut fragment overdraw)
    float aaMargin = (bodyPx <= 2.0 && wickPx <= 1.5) ? 0.85 : 2.0;
    float minX = centerX - max(bodyHalf.x, wickHalf.x) - aaMargin;
    float maxX = centerX + max(bodyHalf.x, wickHalf.x) + aaMargin;
    float minY = min(yHigh, yBodyTop) - aaMargin;
    float maxY = max(yLow, yBodyBottom) + aaMargin;

    // Map aQuad [-1, 1] to bounding box
    float pxX = mix(minX, maxX, (aQuad.x + 1.0) * 0.5);
    float pxY = mix(minY, maxY, (aQuad.y + 1.0) * 0.5);

    vPosRelBody = vec2(pxX - bodyCenter.x, pxY - bodyCenter.y);
    vBodyHalfSize = bodyHalf;

    vPosRelWick = vec2(pxX - wickCenter.x, pxY - wickCenter.y);
    vWickHalfSize = wickHalf;

    vIsUp = aIsUp;
    vIsLast = (uLastIndex >= 0.0 && abs(aIndex - uLastIndex) < 0.5) ? 1.0 : 0.0;
    float maxCornerPx = min(bodyHalf.x * 0.35, bodyHalf.y * 0.35);
    vRadius = bodyPx >= 5.0 ? min(uCornerRadius * effDprX, maxCornerPx) : 0.0;

    // Convert physical pixel coordinate to WebGL NDC [-1, 1]
    float ndcX = (pxX / vpSize.x) * 2.0 - 1.0;
    float ndcY = 1.0 - (pxY / vpSize.y) * 2.0;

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
in float vIsLast;

uniform vec4 uBullColor;
uniform vec4 uBearColor;
uniform vec4 uBullWickColor;
uniform vec4 uBearWickColor;
uniform vec4 uBorderColor;
uniform vec4 uBullBorderColor;
uniform vec4 uBearBorderColor;
uniform float uBorderWidth;
uniform float uDpr;
uniform float uIsDark;
uniform float uWickAlpha;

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

    // Physical-pixel antialiasing (0.5px transition: exact 1.0 inside / 0.0 outside snapped edges)
    float aa = 0.5;
    float alphaBody = 1.0 - smoothstep(-aa, aa, dBody);
    float alphaWick = 1.0 - smoothstep(-aa, aa, dWick);

    if (alphaBody <= 0.001 && alphaWick <= 0.001) {
        discard;
    }

    vec4 bodyColor = vIsUp > 0.5 ? uBullColor : uBearColor;
    vec4 wickColor = vIsUp > 0.5 ? uBullWickColor : uBearWickColor;
    wickColor.a *= clamp(uWickAlpha > 0.0 ? uWickAlpha : 0.78, 0.25, 1.0);

    float borderPx = uBorderWidth * max(1.0, uDpr);
    vec4 activeBorderColor = vIsUp > 0.5 ? uBullBorderColor : uBearBorderColor;

    // Obsidian Glass SDF bevel & inner specular rim (disabled when explicit candle outline border is active)
    if (borderPx <= 0.1) {
        if (uIsDark > 0.5 && vBodyHalfSize.y >= 2.0) {
            float normY = clamp(0.5 - (vPosRelBody.y / max(1.0, vBodyHalfSize.y)) * 0.5, 0.0, 1.0);
            float sheen = mix(0.91, 1.09, normY);
            bodyColor.rgb = clamp(bodyColor.rgb * sheen, 0.0, 1.0);
        }
        if (vBodyHalfSize.x >= 2.5 && vBodyHalfSize.y >= 3.0) {
            float rimDist = abs(dBody + 0.65);
            float innerRim = (1.0 - smoothstep(0.0, 1.15, rimDist)) * alphaBody;
            float rimStrength = uIsDark > 0.5
                ? (vIsLast > 0.5 ? 0.26 : (vIsUp > 0.5 ? 0.16 : 0.12))
                : 0.08;
            bodyColor.rgb = mix(bodyColor.rgb, vec3(1.0), innerRim * rimStrength);
        }
    }

    // Crisp per-side candle border inside body (supports hollow/monochrome candles)
    if (borderPx > 0.1) {
        vec4 resolvedBorder = activeBorderColor.a > 0.01 ? activeBorderColor : uBorderColor;
        if (resolvedBorder.a > 0.01) {
            float dBorder = abs(dBody + borderPx * 0.5) - borderPx * 0.5;
            float borderAlpha = (1.0 - smoothstep(-aa, aa, dBorder)) * alphaBody;
            bodyColor.rgb = mix(bodyColor.rgb, resolvedBorder.rgb, borderAlpha * resolvedBorder.a);
            bodyColor.a = max(bodyColor.a, borderAlpha * resolvedBorder.a);
        }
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
