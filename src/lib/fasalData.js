import { SCENARIO_PRESETS } from './crops.js';

export const CROP_STAGES = [
  'Germination',
  'Vegetative',
  'Tasseling / Flowering',
  'Grain Fill',
  'Harvest Ready',
];

export const EXPENSE_CATEGORIES = [
  'Seeds',
  'Fertiliser',
  'Irrigation',
  'Labour',
  'Crop Care',
  'Transport',
  'Other',
];

/**
 * Generates an illustrative sample maize-leaf observation image on canvas
 * so evaluators can test initial vs follow-up visual comparison immediately.
 */
export function generateSampleLeafPhoto(variant = 'initial') {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');

  // Natural field soil/sky backdrop
  ctx.fillStyle = '#384632';
  ctx.fillRect(0, 0, 480, 300);

  // Leaf blade
  ctx.fillStyle = variant === 'initial' ? '#618C3A' : '#4C8A38';
  ctx.beginPath();
  ctx.moveTo(30, 240);
  ctx.quadraticCurveTo(220, 40, 455, 85);
  ctx.quadraticCurveTo(280, 220, 30, 240);
  ctx.fill();

  // Midrib vein
  ctx.strokeStyle = '#DCE8B8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(35, 236);
  ctx.quadraticCurveTo(235, 130, 448, 88);
  ctx.stroke();

  // Lesions / spots (more prominent in initial, reduced/dry-edged in follow-up)
  const spots =
    variant === 'initial'
      ? [
          [165, 155, 16, 8, '#8E622B'],
          [215, 135, 20, 9, '#7A4E21'],
          [260, 125, 18, 8, '#9C6F32'],
          [305, 112, 15, 7, '#7A4E21'],
          [190, 175, 14, 6, '#B08A3A'],
        ]
      : [
          [170, 155, 10, 5, '#8A7B56'],
          [220, 136, 11, 5, '#8A7B56'],
          [265, 126, 9, 4, '#998B6A'],
        ];

  for (const [x, y, rx, ry, color] of spots) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(20, 51, 37, 0.88)';
  ctx.fillRect(12, 12, 295, 28);
  ctx.fillStyle = '#F7F5EE';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(
    variant === 'initial'
      ? 'DEMO SAMPLE · Day 38 Initial Leaf Observation'
      : 'DEMO SAMPLE · Day 42 Follow-Up Observation',
    20,
    30
  );

  return canvas.toDataURL('image/jpeg', 0.82);
}

export function daysBetweenDates(startIso, endIso = new Date().toISOString().slice(0, 10)) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  return Math.max(0, Math.round((end - start) / (1000 * 60 * 60 * 24)));
}

export function createDemoFields() {
  const today = new Date();
  const daysAgoIso = (days) => {
    const d = new Date(today);
    d.setDate(d.getDate() - days);
    return d.toISOString().slice(0, 10);
  };

  const initialLeaf = generateSampleLeafPhoto('initial');
  const followUpLeaf = generateSampleLeafPhoto('followup');

  return [
    {
      id: 'field-demo-katihar-01',
      name: 'Field 01 — Katihar Maize (Demo)',
      cropId: 'maize',
      district: 'Katihar',
      areaKatha: 15,
      sowingDate: daysAgoIso(42),
      confirmedStage: 'Vegetative',
      isDemo: true,
      events: [
        {
          id: 'evt-1',
          date: daysAgoIso(42),
          type: 'sowing',
          title: 'Sowing & Basal Seed Input',
          notes: 'Sown hybrid yellow maize across 15 katha plot with basal DAP application.',
          stage: 'Germination',
          costINR: 3400,
          expenseCategory: 'Seeds',
          imageDataUrl: '',
        },
        {
          id: 'evt-2',
          date: daysAgoIso(30),
          type: 'activity',
          title: 'Uniform Emergence Confirmed',
          notes: 'Good germination across rows; light weeding completed.',
          stage: 'Germination',
          costINR: 900,
          expenseCategory: 'Labour',
          imageDataUrl: '',
        },
        {
          id: 'evt-3',
          date: daysAgoIso(17),
          type: 'expense',
          title: 'First Irrigation & Urea Top-Dress',
          notes: 'Diesel pump irrigation (4 hours) and top-dressed urea.',
          stage: 'Vegetative',
          costINR: 1650,
          expenseCategory: 'Irrigation',
          imageDataUrl: '',
        },
        {
          id: 'evt-4',
          date: daysAgoIso(4),
          type: 'health_observation',
          title: 'Health Case #004 Opened',
          notes: 'Noticed tan-brown oval lesions on lower leaves in east corner after humid spell.',
          stage: 'Vegetative',
          costINR: 0,
          expenseCategory: null,
          imageDataUrl: initialLeaf,
        },
        {
          id: 'evt-5',
          date: daysAgoIso(3),
          type: 'expense',
          title: 'Field Intervention Recorded',
          notes: 'Removed heavily spotted lower leaves, improved drainage, and applied KVK-recommended foliar spray.',
          stage: 'Vegetative',
          costINR: 650,
          expenseCategory: 'Crop Care',
          imageDataUrl: '',
        },
        {
          id: 'evt-6',
          date: daysAgoIso(0),
          type: 'health_observation',
          title: 'Health Case #004 Follow-Up',
          notes: 'Newer upper leaves appear clean; older spots dried out.',
          stage: 'Vegetative',
          costINR: 0,
          expenseCategory: null,
          imageDataUrl: followUpLeaf,
        },
      ],
      healthCases: [
        {
          id: 'HC-004',
          title: 'Lower Leaf Oval Lesions (East Corner)',
          status: 'Improved (Visual)',
          openedDate: daysAgoIso(4),
          initialObservation: {
            date: daysAgoIso(4),
            notes: 'Tan-brown oval spots appearing on 3 lower leaves after humid nights.',
            images: initialLeaf ? [initialLeaf] : [],
            aiAssessment: {
              summary: 'Submitted photo shows elongated tan-brown spots along leaf veins typical of foliar stress or early leaf blight.',
              visibleEvidence: [
                'Elliptical tan-brown lesions along lower leaf blade',
                'Green upper tissue remains mostly intact',
              ],
              possibleExplanations: [
                'Fungal leaf spot / Turcicum leaf blight favored by humid nights',
                'Localized nutrient or moisture stress on older lower leaves',
              ],
              followUpQuestions: [
                'Are spots spreading upward to new whorl leaves?',
                'Did the east corner hold standing rainwater recently?',
                'Roughly how many plants out of 20 show similar marks?',
              ],
              safeNextStep: 'Inspect 10 neighbouring plants, clear standing moisture, and confirm with local KVK before spraying.',
            },
          },
          intervention: {
            date: daysAgoIso(3),
            actionTaken: 'Cleared standing water in east corner, pruned severely spotted lower leaves, and applied KVK-advised spray.',
            costINR: 650,
          },
          followUp: {
            date: daysAgoIso(0),
            notes: 'New leaves in whorl look healthy; older spots stopped expanding.',
            imageDataUrl: followUpLeaf,
            visualComparison: {
              trend: 'improved',
              comparisonSummary: 'Follow-up image shows fewer active lesions and cleaner surrounding leaf tissue compared to Day 38. (Visual comparison only; not proof of causation.)',
              visibleChanges: [
                'Lesion edges appear dry rather than expanding',
                'Surrounding green leaf blade looks more uniform',
              ],
              nextQuestions: [
                'Do upper whorl leaves remain spot-free over the next 5 days?',
              ],
            },
          },
        },
      ],
      harvestConfig: {
        moistureEnabled: true,
        ...SCENARIO_PRESETS[0].input,
      },
    },
  ];
}
