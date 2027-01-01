import assert from 'node:assert/strict';
import test from 'node:test';
import { alertStyle, interaction, paletteFor } from './theme.ts';

function rgb(hex) {
  return [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16));
}

function over(fill, background, alpha = fill.length === 9 ? parseInt(fill.slice(7), 16) / 255 : 1) {
  return rgb(fill).map((value, i) => value * alpha + background[i] * (1 - alpha));
}

function luminance(color) {
  const [r, g, b] = color.map(channel => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground, background) {
  const fg = luminance(foreground);
  const bg = luminance(background);
  return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
}

for (const scheme of ['light', 'dark']) {
  for (const solid of [false, true]) {
    test(scheme + ' contrast on ' + (solid ? 'opaque' : 'translucent') + ' surfaces', () => {
      const c = paletteFor(scheme, solid);
      function check(role, background, minimum = 4.5, alpha = 1) {
        const ratio = contrast(over(c[role], background, alpha), background);
        assert.ok(ratio >= minimum, role + ' on ' + background.map(Math.round) + ' has ' + ratio.toFixed(2) + ':1 contrast');
      }

      for (const base of [c.canvas, c.canvasGlow, c.canvasShade]) {
        const canvas = rgb(base);
        const surfaces = [canvas, over(c.surfaceModal, over(c.scrim, canvas)), over(c.editorField, canvas)];
        for (const fill of [c.sharedCard, c.selectedSpace, c.spaceOption]) {
          const glass = over(fill, canvas);
          surfaces.push(glass, over(c.reflection, glass));
        }
        for (const bg of surfaces) {
          for (const role of ['textPrimary', 'textSecondary', 'brandPrimary', 'statePositive', 'stateWarning', 'stateNegative']) {
            check(role, bg);
            check(role, bg, 4.5, interaction.pressedOpacity);
          }
          for (const role of ['focus', 'fieldBorder']) check(role, bg, 3);
          for (const [label, fill] of [['onBrand', 'brandPrimary'], ['onAdd', 'add'], ['onNegative', 'stateNegative']]) {
            check(label, rgb(c[fill]));
            const pressed = over(c[fill], bg, interaction.pressedOpacity);
            const fg = over(c[label], bg, interaction.pressedOpacity);
            const ratio = contrast(fg, pressed);
            assert.ok(ratio >= 4.5, label + ' pressed ' + ratio.toFixed(2));
          }
        }
        for (const accent of [c.brandPrimary, c.stateNegative, c.stateWarning, c.statePositive]) {
          const alert = over(accent + alertStyle.fillAlpha, canvas);
          check('textSecondary', alert);
          check('brandPrimary', alert);
        }
        check('textSecondary', over(c.segmentedTrack, canvas));
        check('textPrimary', over(c.segmentedSelected, over(c.segmentedTrack, canvas)));
      }
      // Text or a bright chart can scroll directly beneath floating navigation.
      for (const behind of ['#FFFFFF', '#000000']) {
        const nav = over(c.navigation, rgb(behind));
        check('textSecondary', nav);
        check('brandPrimary', over(c.selectedSpace, nav));
        check('focus', nav, 3);
      }
      for (const role of ['chartBar', 'spendingMeter', 'meterExcess']) check(role, rgb(c.meterTrack), 3);
    });
  }
}
