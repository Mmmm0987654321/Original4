import {
  registerOverlay,
  utils,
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

function getPrecision(chart: any, yAxis: any, paneId: string): number {
  if (!chart) return 2;
  if (yAxis && typeof yAxis.isInCandle === 'function' && yAxis.isInCandle()) {
    return chart.getSymbol()?.pricePrecision ?? 2;
  }
  const indicators = chart.getIndicators?.({ paneId }) ?? [];
  if (indicators.length > 0) {
    return Math.max(...indicators.map((ind: any) => ind.precision ?? 2));
  }
  return chart.getSymbol()?.pricePrecision ?? 2;
}

type LineAttrs = {
  coordinates: Coordinate[];
};

function getRayLine(coordinates: Coordinate[], bounding: any): LineAttrs | LineAttrs[] {
  if (coordinates.length > 1) {
    let coordinate: Coordinate;
    if (coordinates[0].x === coordinates[1].x && coordinates[0].y !== coordinates[1].y) {
      if (coordinates[0].y < coordinates[1].y) {
        coordinate = {
          x: coordinates[0].x,
          y: bounding?.height ?? 0,
        };
      } else {
        coordinate = {
          x: coordinates[0].x,
          y: 0,
        };
      }
    } else if (coordinates[0].x > coordinates[1].x) {
      coordinate = {
        x: 0,
        y: utils.getLinearYFromCoordinates(coordinates[0], coordinates[1], { x: 0, y: coordinates[0].y }),
      };
    } else {
      coordinate = {
        x: bounding?.width ?? 0,
        y: utils.getLinearYFromCoordinates(coordinates[0], coordinates[1], { x: bounding?.width ?? 0, y: coordinates[0].y }),
      };
    }
    return { coordinates: [coordinates[0], coordinate] };
  }
  return [];
}

let registered = false;

export function ensureAnonymousLiquidDrawingExtensions(): void {
  if (registered) {
    return;
  }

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
        const kb = utils.getLinearSlopeIntercept(p1, p2);
        let angle = 0;
        if (kb) {
          angle = Math.atan(kb[0]);
          if (p2.x < p1.x) {
            angle += Math.PI;
          }
        } else {
          if (p2.y > p1.y) {
            angle = Math.PI / 2;
          } else {
            angle = (Math.PI / 2) * 3;
          }
        }
        const rotated1 = getRotateCoordinate({ x: p2.x - 8, y: p2.y - 4 }, p2, angle);
        const rotated2 = getRotateCoordinate({ x: p2.x - 8, y: p2.y + 4 }, p2, angle);
        return [
          {
            type: 'line',
            attrs: { coordinates: [p1, p2] },
          },
          {
            type: 'line',
            attrs: { coordinates: [rotated1, p2, rotated2] },
            ignoreEvent: true,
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
      return [
        {
          type: 'polygon',
          attrs: {
            coordinates,
          },
          styles: { style: 'stroke_fill' },
        },
      ];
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
    performEventPressedMove: ({ points, performPointIndex, performPoint }) => {
      if (performPointIndex < 2) {
        points[0].value = performPoint.value;
        points[1].value = performPoint.value;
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
            ignoreEvent: true,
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

  // 8. Three Waves
  const threeWaves: OverlayTemplate = {
    name: 'threeWaves',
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
      coordinates.forEach((coord, i) => {
        figures.push({
          type: 'text',
          attrs: {
            x: coord.x,
            y: coord.y,
            text: `(${i})`,
            align: 'center',
            baseline: 'bottom',
          },
          ignoreEvent: true,
        });
      });
      return figures;
    },
  };

  // 9. Five Waves
  const fiveWaves: OverlayTemplate = {
    name: 'fiveWaves',
    totalStep: 7,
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
      coordinates.forEach((coord, i) => {
        figures.push({
          type: 'text',
          attrs: {
            x: coord.x,
            y: coord.y,
            text: `(${i})`,
            align: 'center',
            baseline: 'bottom',
          },
          ignoreEvent: true,
        });
      });
      return figures;
    },
  };

  // 10. Eight Waves
  const eightWaves: OverlayTemplate = {
    name: 'eightWaves',
    totalStep: 10,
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
      coordinates.forEach((coord, i) => {
        figures.push({
          type: 'text',
          attrs: {
            x: coord.x,
            y: coord.y,
            text: `(${i})`,
            align: 'center',
            baseline: 'bottom',
          },
          ignoreEvent: true,
        });
      });
      return figures;
    },
  };

  // 11. Fibonacci Segment
  const fibonacciSegment: OverlayTemplate = {
    name: 'fibonacciSegment',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates, overlay, yAxis, chart }) => {
      if (coordinates.length > 1) {
        const points = overlay.points;
        const prec = getPrecision(chart, yAxis, overlay.paneId);
        const yDif = coordinates[0].y - coordinates[1].y;
        const valueDif = points[0].value - points[1].value;
        const percents = [1, 0.786, 0.618, 0.5, 0.382, 0.236, 0];
        const minX = Math.min(coordinates[0].x, coordinates[1].x);

        const lines: Array<{ coordinates: Coordinate[] }> = [];
        const texts: Array<{ x: number; y: number; text: string; baseline: string }> = [];

        percents.forEach((percent) => {
          const y = coordinates[1].y + yDif * percent;
          const price = points[1].value + valueDif * percent;
          lines.push({
            coordinates: [
              { x: coordinates[0].x, y },
              { x: coordinates[1].x, y },
            ],
          });
          texts.push({
            x: minX,
            y,
            text: `${price.toFixed(prec)} (${(percent * 100).toFixed(percent === 0 || percent === 1 || percent === 0.5 ? 0 : 1)}%)`,
            baseline: 'bottom',
          });
        });

        return [
          {
            type: 'line',
            attrs: lines,
          },
          {
            type: 'text',
            attrs: texts,
            ignoreEvent: true,
          },
        ];
      }
      return [];
    },
  };

  // 12. Fibonacci Circle
  const fibonacciCircle: OverlayTemplate = {
    name: 'fibonacciCircle',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates }) => {
      if (coordinates.length > 1) {
        const radius = Math.sqrt(
          Math.pow(Math.abs(coordinates[0].x - coordinates[1].x), 2) +
          Math.pow(Math.abs(coordinates[0].y - coordinates[1].y), 2)
        );
        const percents = [0.236, 0.382, 0.5, 0.618, 0.786, 1];
        const circles: Array<{ x: number; y: number; r: number }> = [];
        const texts: Array<{ x: number; y: number; text: string; align: string; baseline: string }> = [];

        percents.forEach((percent) => {
          const r = radius * percent;
          circles.push({
            x: coordinates[0].x,
            y: coordinates[0].y,
            r,
          });
          texts.push({
            x: coordinates[0].x,
            y: coordinates[0].y + r + 6,
            text: `${(percent * 100).toFixed(percent === 0.5 || percent === 1 ? 0 : 1)}%`,
            align: 'center',
            baseline: 'top',
          });
        });

        return [
          {
            type: 'circle',
            attrs: circles,
            styles: { style: 'stroke' },
          },
          {
            type: 'text',
            attrs: texts,
            ignoreEvent: true,
          },
        ];
      }
      return [];
    },
  };

  // 13. Fibonacci Spiral
  const fibonacciSpiral: OverlayTemplate = {
    name: 'fibonacciSpiral',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates, bounding }) => {
      if (coordinates.length > 1) {
        const startRadius = getDistance(coordinates[0], coordinates[1]) / Math.sqrt(24);
        const flag = coordinates[1].x > coordinates[0].x ? 0 : 1;
        const kb = utils.getLinearSlopeIntercept(coordinates[0], coordinates[1]);
        let offsetAngle: number;
        if (kb) {
          offsetAngle = Math.atan(kb[0]) + Math.PI * flag;
        } else {
          if (coordinates[1].y > coordinates[0].y) {
            offsetAngle = Math.PI / 2;
          } else {
            offsetAngle = (Math.PI / 2) * 3;
          }
        }

        const rotateCenter1 = getRotateCoordinate(
          {
            x: coordinates[0].x - startRadius,
            y: coordinates[0].y,
          },
          coordinates[0],
          offsetAngle
        );
        const rotateCenter2 = getRotateCoordinate(
          {
            x: coordinates[0].x - startRadius,
            y: coordinates[0].y - startRadius,
          },
          coordinates[0],
          offsetAngle
        );

        const arcs: Array<{ x: number; y: number; r: number; startAngle: number; endAngle: number }> = [
          {
            x: rotateCenter1.x,
            y: rotateCenter1.y,
            r: startRadius,
            startAngle: offsetAngle,
            endAngle: offsetAngle + Math.PI / 2,
          },
          {
            x: rotateCenter2.x,
            y: rotateCenter2.y,
            r: startRadius * 2,
            startAngle: offsetAngle + Math.PI / 2,
            endAngle: offsetAngle + Math.PI,
          },
        ];

        let x = coordinates[0].x - startRadius;
        let y = coordinates[0].y - startRadius;

        for (let i = 2; i < 9; i++) {
          const r = arcs[i - 2].r + arcs[i - 1].r;
          let startAngle = offsetAngle;
          switch (i % 4) {
            case 0: {
              startAngle = offsetAngle;
              x -= arcs[i - 2].r;
              break;
            }
            case 1: {
              startAngle = offsetAngle + Math.PI / 2;
              y -= arcs[i - 2].r;
              break;
            }
            case 2: {
              startAngle = offsetAngle + Math.PI;
              x += arcs[i - 2].r;
              break;
            }
            case 3: {
              startAngle = offsetAngle + (Math.PI / 2) * 3;
              y += arcs[i - 2].r;
              break;
            }
          }
          const endAngle = startAngle + Math.PI / 2;
          const center = getRotateCoordinate({ x, y }, coordinates[0], offsetAngle);
          arcs.push({
            x: center.x,
            y: center.y,
            r,
            startAngle,
            endAngle,
          });
        }

        return [
          {
            type: 'arc',
            attrs: arcs,
          },
          {
            type: 'line',
            attrs: getRayLine(coordinates, bounding),
          },
        ];
      }
      return [];
    },
  };

  // 14. Fibonacci Speed Resistance Fan
  const fibonacciSpeedResistanceFan: OverlayTemplate = {
    name: 'fibonacciSpeedResistanceFan',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates, bounding }) => {
      const lines1: Array<{ coordinates: Coordinate[] }> = [];
      let lines2: LineAttrs[] = [];
      const texts: Array<{ x: number; y: number; text: string }> = [];

      if (coordinates.length > 1) {
        const xOffset = coordinates[1].x > coordinates[0].x ? -38 : 4;
        const yOffset = coordinates[1].y > coordinates[0].y ? -2 : 20;
        const xDistance = coordinates[1].x - coordinates[0].x;
        const yDistance = coordinates[1].y - coordinates[0].y;
        const percents = [1, 0.75, 0.618, 0.5, 0.382, 0.25, 0];

        percents.forEach((percent) => {
          const x = coordinates[1].x - xDistance * percent;
          const y = coordinates[1].y - yDistance * percent;

          lines1.push({
            coordinates: [
              { x, y: coordinates[0].y },
              { x, y: coordinates[1].y },
            ],
          });
          lines1.push({
            coordinates: [
              { x: coordinates[0].x, y },
              { x: coordinates[1].x, y },
            ],
          });

          lines2 = lines2.concat(
            getRayLine(
              [
                coordinates[0],
                { x, y: coordinates[1].y },
              ],
              bounding
            )
          );
          lines2 = lines2.concat(
            getRayLine(
              [
                coordinates[0],
                { x: coordinates[1].x, y },
              ],
              bounding
            )
          );

          const text = percent.toFixed(3);
          texts.unshift({
            x: coordinates[0].x + xOffset,
            y: y + 10,
            text,
          });
          texts.unshift({
            x: x - 18,
            y: coordinates[0].y + yOffset,
            text,
          });
        });

        return [
          {
            type: 'line',
            attrs: lines1,
          },
          {
            type: 'line',
            attrs: lines2,
          },
          {
            type: 'text',
            attrs: texts,
            ignoreEvent: true,
          },
        ];
      }
      return [];
    },
  };

  // 15. Fibonacci Extension
  const fibonacciExtension: OverlayTemplate = {
    name: 'fibonacciExtension',
    totalStep: 4,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates, overlay, yAxis, chart }) => {
      const figures: OverlayFigure[] = [];
      if (coordinates.length > 1) {
        figures.push({
          type: 'line',
          attrs: { coordinates },
          styles: { style: 'dashed', dashedValue: [2, 2] },
        });
      }
      if (coordinates.length > 2) {
        const points = overlay.points;
        const prec = getPrecision(chart, yAxis, overlay.paneId);
        const valueDif = points[1].value - points[0].value;
        const yDif = coordinates[1].y - coordinates[0].y;
        const percents = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
        const minX = Math.min(coordinates[1].x, coordinates[2].x);

        const lines: Array<{ coordinates: Coordinate[] }> = [];
        const texts: Array<{ x: number; y: number; text: string; baseline: string }> = [];

        percents.forEach((percent) => {
          const y = coordinates[2].y + yDif * percent;
          const price = points[2].value + valueDif * percent;
          lines.push({
            coordinates: [
              { x: coordinates[1].x, y },
              { x: coordinates[2].x, y },
            ],
          });
          texts.push({
            x: minX,
            y,
            text: `${price.toFixed(prec)} (${(percent * 100).toFixed(percent === 0 || percent === 1 || percent === 0.5 ? 0 : 1)}%)`,
            baseline: 'bottom',
          });
        });

        figures.push({
          type: 'line',
          attrs: lines,
        });
        figures.push({
          type: 'text',
          attrs: texts,
          ignoreEvent: true,
        });
      }
      return figures;
    },
  };

  // 16. Gann Box
  const gannBox: OverlayTemplate = {
    name: 'gannBox',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates }) => {
      if (coordinates.length > 1) {
        const point0 = coordinates[0];
        const point1 = coordinates[1];
        const x1 = point0.x;
        const y1 = point0.y;
        const x2 = point1.x;
        const y2 = point1.y;
        const quarterYDis = (y2 - y1) / 4;
        const xDis = x2 - x1;

        const dashedLines: Array<{ coordinates: Coordinate[] }> = [
          // A: point0 -> { x2, y2 - quarterYDis }
          { coordinates: [point0, { x: x2, y: y2 - quarterYDis }] },
          // B: point0 -> { x2, y2 - quarterYDis * 2 }
          { coordinates: [point0, { x: x2, y: y2 - quarterYDis * 2 }] },
          // C: { x1, y2 } -> { x2, y1 + quarterYDis }
          { coordinates: [{ x: x1, y: y2 }, { x: x2, y: y1 + quarterYDis }] },
          // D: { x1, y2 } -> { x2, y1 + quarterYDis * 2 }
          { coordinates: [{ x: x1, y: y2 }, { x: x2, y: y1 + quarterYDis * 2 }] },
          // E: point0 -> { x1 + xDis * 0.236, y: y2 }
          { coordinates: [point0, { x: x1 + xDis * 0.236, y: y2 }] },
          // F: point0 -> { x1 + xDis * 0.5, y: y2 }
          { coordinates: [point0, { x: x1 + xDis * 0.5, y: y2 }] },
          // G: { x1, y2 } -> { x1 + xDis * 0.236, y: y1 }
          { coordinates: [{ x: x1, y: y2 }, { x: x1 + xDis * 0.236, y: y1 }] },
          // H: { x1, y2 } -> { x1 + xDis * 0.5, y: y1 }
          { coordinates: [{ x: x1, y: y2 }, { x: x1 + xDis * 0.5, y: y1 }] },
        ];

        const solidLines: Array<{ coordinates: Coordinate[] }> = [
          // point0 -> point1
          { coordinates: [point0, point1] },
          // { x1, y2 } -> { x2, y1 }
          { coordinates: [{ x: x1, y: y2 }, { x: x2, y: y1 }] },
        ];

        return [
          // FIRST: outer rectangle as a native LINE figure with 4 edges
          {
            type: 'line',
            attrs: [
              { coordinates: [point0, { x: x2, y: y1 }] },
              { coordinates: [{ x: x2, y: y1 }, point1] },
              { coordinates: [point1, { x: x1, y: y2 }] },
              { coordinates: [{ x: x1, y: y2 }, point0] },
            ],
          },
          // SECOND: polygon using those 4 rectangle corners
          {
            type: 'polygon',
            attrs: {
              coordinates: [
                point0,
                { x: x2, y: y1 },
                point1,
                { x: x1, y: y2 },
              ],
            },
            styles: { style: 'fill' },
            ignoreEvent: true,
          },
          // THIRD: dashedLines
          {
            type: 'line',
            attrs: dashedLines,
            styles: { style: 'dashed' },
          },
          // FOURTH: solidLines
          {
            type: 'line',
            attrs: solidLines,
          },
        ];
      }
      return [];
    },
  };

  // 17. Measure
  const measure: OverlayTemplate = {
    name: 'measure',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ overlay, coordinates, bounding }) => {
      if (coordinates.length > 1) {
        const leftToRight = coordinates[0].x < coordinates[1].x;
        const topToBottom = coordinates[0].y < coordinates[1].y;

        const centerCoordinate = {
          x: Math.round((coordinates[0].x + coordinates[1].x) / 2),
          y: Math.round((coordinates[0].y + coordinates[1].y) / 2),
        };

        const {
          backgroundColor = 'rgba(33, 150, 243, 0.1)',
          tipBackgroundColor = '#2196F3',
          lineColor = '#2196F3',
        } = (overlay.styles ?? {}) as any;

        const figures: OverlayFigure[] = [
          // FIRST figure: selection polygon of the four rectangle corners
          {
            type: 'polygon',
            attrs: {
              coordinates: [
                coordinates[0],
                { x: coordinates[1].x, y: coordinates[0].y },
                coordinates[1],
                { x: coordinates[0].x, y: coordinates[1].y },
              ],
            },
            styles: {
              style: 'stroke_fill',
              color: backgroundColor,
              borderColor: lineColor,
            },
          },
          // SECOND: center horizontal line
          {
            type: 'line',
            attrs: {
              coordinates: [
                { x: coordinates[0].x, y: centerCoordinate.y },
                { x: coordinates[1].x, y: centerCoordinate.y },
              ],
            },
            styles: { color: lineColor },
            ignoreEvent: true,
          },
          // THIRD: center vertical line
          {
            type: 'line',
            attrs: {
              coordinates: [
                { x: centerCoordinate.x, y: coordinates[0].y },
                { x: centerCoordinate.x, y: coordinates[1].y },
              ],
            },
            styles: { color: lineColor },
            ignoreEvent: true,
          },
          // Horizontal arrowhead: 6px x 4px structure based on leftToRight
          {
            type: 'line',
            attrs: {
              coordinates: leftToRight
                ? [
                    { x: coordinates[1].x - 6, y: centerCoordinate.y - 4 },
                    { x: coordinates[1].x, y: centerCoordinate.y },
                    { x: coordinates[1].x - 6, y: centerCoordinate.y + 4 },
                  ]
                : [
                    { x: coordinates[1].x + 6, y: centerCoordinate.y - 4 },
                    { x: coordinates[1].x, y: centerCoordinate.y },
                    { x: coordinates[1].x + 6, y: centerCoordinate.y + 4 },
                  ],
            },
            styles: { color: lineColor },
            ignoreEvent: true,
          },
          // Vertical arrowhead: 4px x 6px structure based on topToBottom
          {
            type: 'line',
            attrs: {
              coordinates: topToBottom
                ? [
                    { x: centerCoordinate.x - 4, y: coordinates[1].y - 6 },
                    { x: centerCoordinate.x, y: coordinates[1].y },
                    { x: centerCoordinate.x + 4, y: coordinates[1].y - 6 },
                  ]
                : [
                    { x: centerCoordinate.x - 4, y: coordinates[1].y + 6 },
                    { x: centerCoordinate.x, y: coordinates[1].y },
                    { x: centerCoordinate.x + 4, y: coordinates[1].y + 6 },
                  ],
            },
            styles: { color: lineColor },
            ignoreEvent: true,
          },
        ];

        const extendData = overlay.extendData as ((points: typeof overlay.points) => string[]) | undefined;
        const texts = extendData?.(overlay.points) ?? [];

        if (texts.length > 0) {
          const tipGap = 8;
          const textGap = 4;
          const horizontalPadding = 12;
          const verticalPadding = 8;

          const height =
            texts.length * 12 +
            (texts.length - 1) * textGap +
            verticalPadding * 2;

          let maxWidth = 0;
          texts.forEach((text) => {
            const textWidth = utils.calcTextWidth(text);
            maxWidth = Math.max(maxWidth, textWidth);
          });

          const width = maxWidth + horizontalPadding * 2;

          let y: number;
          if (topToBottom) {
            y = coordinates[1].y + tipGap;
            if (bounding?.height && y + height > bounding.height) {
              y = coordinates[1].y - tipGap - height;
            }
          } else {
            y = coordinates[1].y - tipGap - height;
            if (y < 0) {
              y = coordinates[1].y + tipGap;
            }
          }

          if (bounding?.height && y + height > bounding.height) {
            y = bounding.height - height;
          }
          if (y < 0) {
            y = 0;
          }

          figures.push({
            type: 'rect',
            attrs: {
              x: centerCoordinate.x - width / 2,
              y,
              width,
              height,
            },
            styles: {
              borderRadius: 4,
              color: tipBackgroundColor,
            },
            ignoreEvent: true,
          });

          texts.forEach((text, i) => {
            figures.push({
              type: 'text',
              attrs: {
                x: centerCoordinate.x,
                y: y + verticalPadding + i * (12 + textGap),
                text,
                align: 'center',
                baseline: 'top',
              },
              styles: {
                backgroundColor: 'none',
                paddingLeft: 0,
                paddingTop: 0,
                paddingRight: 0,
                paddingBottom: 0,
              },
              ignoreEvent: true,
            });
          });
        }

        return figures;
      }
      return [];
    },
  };

  registerOverlay(arrow);
  registerOverlay(rect);
  registerOverlay(circle);
  registerOverlay(triangle);
  registerOverlay(parallelogram);
  registerOverlay(abcd);
  registerOverlay(xabcd);
  registerOverlay(threeWaves);
  registerOverlay(fiveWaves);
  registerOverlay(eightWaves);
  registerOverlay(fibonacciSegment);
  registerOverlay(fibonacciCircle);
  registerOverlay(fibonacciSpiral);
  registerOverlay(fibonacciSpeedResistanceFan);
  registerOverlay(fibonacciExtension);
  registerOverlay(gannBox);
  registerOverlay(measure);

  registered = true;
}
