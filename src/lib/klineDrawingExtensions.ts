import {
  registerOverlay,
  type Coordinate,
  type OverlayFigure,
  type OverlayTemplate,
} from 'klinecharts';

function getDistance(c1: Coordinate, c2: Coordinate): number {
  const dx = c1.x - c2.x;
  const dy = c1.y - c2.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function getRotateCoordinate(coordinate: Coordinate, target: Coordinate, angle: number): Coordinate {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = coordinate.x - target.x;
  const dy = coordinate.y - target.y;
  return {
    x: dx * cos - dy * sin + target.x,
    y: dx * sin + dy * cos + target.y,
  };
}

let registered = false;

export function ensureAnonymousLiquidDrawingExtensions(): void {
  if (registered) {
    return;
  }
  registered = true;

  // 1. Arrow
  const arrow: OverlayTemplate = {
    name: 'arrow',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates }) => {
      if (coordinates.length > 1) {
        const p1 = coordinates[0];
        const p2 = coordinates[1];
        const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        const armLen = 12;
        const arrowAngle = Math.PI / 6;
        const arm1: Coordinate = {
          x: p2.x - armLen * Math.cos(angle - arrowAngle),
          y: p2.y - armLen * Math.sin(angle - arrowAngle),
        };
        const arm2: Coordinate = {
          x: p2.x - armLen * Math.cos(angle + arrowAngle),
          y: p2.y - armLen * Math.sin(angle + arrowAngle),
        };
        return [
          {
            type: 'line',
            attrs: { coordinates: [p1, p2] },
          },
          {
            type: 'line',
            attrs: { coordinates: [arm1, p2, arm2] },
          },
        ];
      }
      return [];
    },
  };

  // 2. Rectangle
  const rect: OverlayTemplate = {
    name: 'rect',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates }) => {
      if (coordinates.length > 1) {
        const p1 = coordinates[0];
        const p2 = coordinates[1];
        return [
          {
            type: 'polygon',
            attrs: {
              coordinates: [
                p1,
                { x: p2.x, y: p1.y },
                p2,
                { x: p1.x, y: p2.y },
              ],
            },
            styles: { style: 'stroke_fill' },
          },
        ];
      }
      return [];
    },
  };

  // 3. Circle
  const circle: OverlayTemplate = {
    name: 'circle',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates }) => {
      if (coordinates.length > 1) {
        return [
          {
            type: 'circle',
            attrs: {
              x: coordinates[0].x,
              y: coordinates[0].y,
              r: getDistance(coordinates[0], coordinates[1]),
            },
            styles: { style: 'stroke_fill' },
          },
        ];
      }
      return [];
    },
  };

  // 4. Triangle
  const triangle: OverlayTemplate = {
    name: 'triangle',
    totalStep: 4,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates }) => {
      if (coordinates.length === 2) {
        return [
          {
            type: 'line',
            attrs: {
              coordinates: [coordinates[0], coordinates[1]],
            },
          },
        ];
      }
      if (coordinates.length > 2) {
        return [
          {
            type: 'polygon',
            attrs: {
              coordinates: [coordinates[0], coordinates[1], coordinates[2]],
            },
            styles: { style: 'stroke_fill' },
          },
        ];
      }
      return [];
    },
  };

  // 5. Parallelogram
  const parallelogram: OverlayTemplate = {
    name: 'parallelogram',
    totalStep: 4,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    performEventMoveForDrawing: ({ currentStep, points, performPoint }) => {
      if (currentStep === 2) {
        points[0].value = performPoint.value;
      }
    },
    performEventPressedMove: ({ points, performPointIndex }) => {
      if (performPointIndex < 2) {
        points[0].value = points[1].value;
      }
    },
    createPointFigures: ({ coordinates }) => {
      if (coordinates.length === 2) {
        return [
          {
            type: 'line',
            attrs: {
              coordinates: [coordinates[0], coordinates[1]],
            },
          },
        ];
      }
      if (coordinates.length > 2) {
        const p1 = coordinates[0];
        const p2 = coordinates[1];
        const p3 = coordinates[2];
        const p4 = {
          x: p1.x + (p3.x - p2.x),
          y: p3.y,
        };
        return [
          {
            type: 'polygon',
            attrs: {
              coordinates: [p1, p2, p3, p4],
            },
            styles: { style: 'stroke_fill' },
          },
        ];
      }
      return [];
    },
  };

  // 6. ABCD Pattern
  const abcd: OverlayTemplate = {
    name: 'abcd',
    totalStep: 5,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates }) => {
      const figures: OverlayFigure[] = [];
      if (coordinates.length > 1) {
        figures.push({
          type: 'line',
          attrs: { coordinates },
        });
      }
      if (coordinates.length > 2) {
        figures.push({
          type: 'line',
          attrs: { coordinates: [coordinates[0], coordinates[2]] },
          styles: { style: 'dashed', dashedValue: [4, 4] },
        });
      }
      if (coordinates.length > 3) {
        figures.push({
          type: 'line',
          attrs: { coordinates: [coordinates[1], coordinates[3]] },
          styles: { style: 'dashed', dashedValue: [4, 4] },
        });
      }
      const labels = ['(A)', '(B)', '(C)', '(D)'];
      coordinates.forEach((coord, i) => {
        if (i < labels.length) {
          figures.push({
            type: 'text',
            attrs: {
              x: coord.x,
              y: coord.y - 8,
              text: labels[i],
              align: 'center',
              baseline: 'bottom',
            },
            ignoreEvent: true,
          });
        }
      });
      return figures;
    },
  };

  // 7. XABCD Pattern
  const xabcd: OverlayTemplate = {
    name: 'xabcd',
    totalStep: 6,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates }) => {
      const figures: OverlayFigure[] = [];
      if (coordinates.length > 2) {
        figures.push({
          type: 'polygon',
          attrs: {
            coordinates: [coordinates[0], coordinates[1], coordinates[2]],
          },
          styles: { style: 'stroke_fill' },
        });
      }
      if (coordinates.length > 4) {
        figures.push({
          type: 'polygon',
          attrs: {
            coordinates: [coordinates[2], coordinates[3], coordinates[4]],
          },
          styles: { style: 'stroke_fill' },
        });
      }
      if (coordinates.length > 1) {
        figures.push({
          type: 'line',
          attrs: { coordinates },
        });
      }
      if (coordinates.length > 2) {
        figures.push({
          type: 'line',
          attrs: { coordinates: [coordinates[0], coordinates[2]] },
          styles: { style: 'dashed', dashedValue: [4, 4] },
        });
      }
      if (coordinates.length > 3) {
        figures.push({
          type: 'line',
          attrs: { coordinates: [coordinates[1], coordinates[3]] },
          styles: { style: 'dashed', dashedValue: [4, 4] },
        });
      }
      if (coordinates.length > 4) {
        figures.push({
          type: 'line',
          attrs: { coordinates: [coordinates[2], coordinates[4]] },
          styles: { style: 'dashed', dashedValue: [4, 4] },
        });
      }
      const labels = ['(X)', '(A)', '(B)', '(C)', '(D)'];
      coordinates.forEach((coord, i) => {
        if (i < labels.length) {
          figures.push({
            type: 'text',
            attrs: {
              x: coord.x,
              y: coord.y - 8,
              text: labels[i],
              align: 'center',
              baseline: 'bottom',
            },
            ignoreEvent: true,
          });
        }
      });
      return figures;
    },
  };

  registerOverlay(arrow);
  registerOverlay(rect);
  registerOverlay(circle);
  registerOverlay(triangle);
  registerOverlay(parallelogram);
  registerOverlay(abcd);
  registerOverlay(xabcd);
}
