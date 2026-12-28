import { Place, RoutePlan } from './route.service';

// Trajeto da demonstração: Boa Vista → Marco Zero, Recife
export const DEMO_TRIP: { origin: Place, destination: Place } = {
  origin: { text: 'Rua Rosário da Boa Vista, Recife', position: [-8.06108, -34.88688] },
  destination: { text: 'Marco Zero, Recife', position: [-8.0632, -34.87087] },
};

// Rota salva no app para a demonstração funcionar mesmo sem internet.
// Geometria gerada com OSRM; os pontos de alagamento são simulados.
export const DEMO_PLAN: RoutePlan = {
  source: 'demo',
  origin: DEMO_TRIP.origin.text,
  destination: DEMO_TRIP.destination.text,
  options: [{
    distance: 2006,
    duration: 1615,
    risk: 10,
    path: [[-8.06108, -34.88688], [-8.06133, -34.88705], [-8.06166, -34.88651], [-8.06206, -34.8859], [-8.06221, -34.88574], [-8.06228, -34.88567], [-8.0623, -34.88568], [-8.06232, -34.88566], [-8.06251, -34.88546], [-8.06249, -34.88543], [-8.06256, -34.88535], [-8.06267, -34.88518], [-8.06268, -34.88515], [-8.06305, -34.88387], [-8.06341, -34.88252], [-8.06336, -34.88248], [-8.06337, -34.88246], [-8.06337, -34.88245], [-8.06339, -34.88246], [-8.06341, -34.8824], [-8.06345, -34.88224], [-8.06359, -34.88173], [-8.06379, -34.88102], [-8.0638, -34.88103], [-8.06382, -34.88103], [-8.06385, -34.88092], [-8.06404, -34.88035], [-8.06431, -34.87937], [-8.06436, -34.87919], [-8.06447, -34.87878], [-8.06448, -34.8787], [-8.06447, -34.87865], [-8.06447, -34.87861], [-8.06444, -34.87848], [-8.06443, -34.87844], [-8.06435, -34.87794], [-8.06429, -34.87762], [-8.06428, -34.87747], [-8.06418, -34.87687], [-8.06417, -34.87676], [-8.06411, -34.87638], [-8.06417, -34.87636], [-8.06419, -34.87636], [-8.06419, -34.87632], [-8.06415, -34.87629], [-8.06414, -34.87627], [-8.06413, -34.87624], [-8.06411, -34.87613], [-8.06414, -34.87609], [-8.06384, -34.87454], [-8.06383, -34.8745], [-8.06378, -34.87451], [-8.06377, -34.87444], [-8.064, -34.87427], [-8.06401, -34.87424], [-8.06402, -34.8742], [-8.064, -34.87385], [-8.06397, -34.87361], [-8.06395, -34.87324], [-8.06391, -34.87296], [-8.06385, -34.87257], [-8.0638, -34.87228], [-8.06378, -34.87222], [-8.06366, -34.87172], [-8.06364, -34.87164], [-8.06364, -34.87157], [-8.06364, -34.87149], [-8.06358, -34.87147], [-8.06352, -34.87146], [-8.06345, -34.87144], [-8.0635, -34.87141], [-8.06346, -34.87141], [-8.06347, -34.87138], [-8.06358, -34.87119], [-8.06358, -34.87118], [-8.06357, -34.87113], [-8.06357, -34.87112], [-8.06357, -34.87111], [-8.06357, -34.87109], [-8.06358, -34.87109], [-8.06358, -34.87108], [-8.06357, -34.87107], [-8.06357, -34.87106], [-8.06338, -34.87097], [-8.06337, -34.87094], [-8.06326, -34.87089], [-8.06324, -34.87088], [-8.06324, -34.87087], [-8.06323, -34.87088], [-8.0632, -34.87087]],
    steps: [
      {
        "instruction": "Vire à esquerda",
        "street": "Avenida Manoel Borba",
        "distance": 222,
        "position": [
          -8.06133,
          -34.88705
        ]
      },
      {
        "instruction": "Vire à direita",
        "street": "Rua Imperatriz Teresa Cristina",
        "distance": 339,
        "position": [
          -8.06249,
          -34.88543
        ]
      },
      {
        "instruction": "Vire à esquerda",
        "street": "Rua Doutor José Mariano",
        "distance": 7,
        "position": [
          -8.06341,
          -34.88252
        ]
      },
      {
        "instruction": "Siga em frente",
        "street": "Rua Nova",
        "distance": 213,
        "position": [
          -8.06404,
          -34.88035
        ]
      },
      {
        "instruction": "Siga em frente",
        "street": "Rua Primeiro de Março",
        "distance": 234,
        "position": [
          -8.06444,
          -34.87848
        ]
      },
      {
        "instruction": "Vire à direita",
        "street": "Avenida Martins de Barros",
        "distance": 10,
        "position": [
          -8.06411,
          -34.87638
        ]
      },
      {
        "instruction": "Vire à direita",
        "street": "Ponte Conde Maurício de Nassau",
        "distance": 8,
        "position": [
          -8.06378,
          -34.87451
        ]
      },
      {
        "instruction": "Mantenha-se à direita",
        "street": "Rua Vigário Tenório",
        "distance": 342,
        "position": [
          -8.06377,
          -34.87444
        ]
      },
      {
        "instruction": "Vire à esquerda",
        "street": "Avenida Alfredo Lisboa",
        "distance": 21,
        "position": [
          -8.06364,
          -34.87149
        ]
      },
      {
        "instruction": "Siga em frente",
        "street": "Pier do Marco Zero",
        "distance": 6,
        "position": [
          -8.06324,
          -34.87087
        ]
      }
    ],
    floodPoints: [
      {
        "street": "Rua Imperatriz Teresa Cristina",
        "level": 3,
        "simulated": true,
        "position": [
          -8.06249,
          -34.88543
        ]
      },
      {
        "street": "Rua Nova",
        "level": 4,
        "simulated": true,
        "position": [
          -8.06404,
          -34.88035
        ]
      },
      {
        "street": "Avenida Martins de Barros",
        "level": 2,
        "simulated": true,
        "position": [
          -8.06411,
          -34.87638
        ]
      }
    ],
  }],
};
