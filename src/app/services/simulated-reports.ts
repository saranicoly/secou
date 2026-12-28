import { LatLng } from './route.service';

// Relatos de alagamento SIMULADOS em ruas do Recife que costumam alagar, para
// demonstrar o desvio de rotas enquanto o backend não fornece dados reais.
export const SIMULATED_REPORTS: { street: string, level: number, position: LatLng, minutesAgo: number }[] = [
  { street: 'Rua Imperatriz Teresa Cristina', level: 3, position: [-8.06249, -34.88543], minutesAgo: 12 },
  { street: 'Rua Nova', level: 4, position: [-8.06404, -34.88035], minutesAgo: 25 },
  { street: 'Avenida Martins de Barros', level: 2, position: [-8.06411, -34.87638], minutesAgo: 40 },
  { street: 'Rua da Aurora', level: 4, position: [-8.06142, -34.88124], minutesAgo: 8 },
  { street: 'Avenida Agamenon Magalhães', level: 3, position: [-8.04447, -34.88856], minutesAgo: 18 },
  { street: 'Rua Imperial', level: 4, position: [-8.07814, -34.90112], minutesAgo: 33 },
  { street: 'Avenida Recife', level: 3, position: [-8.0919, -34.9294], minutesAgo: 50 },
  { street: 'Rua Real da Torre', level: 2, position: [-8.05253, -34.90889], minutesAgo: 15 },
  { street: 'Avenida Caxangá', level: 3, position: [-8.05114, -34.92002], minutesAgo: 22 },
  { street: 'Avenida Conde da Boa Vista', level: 2, position: [-8.05863, -34.88816], minutesAgo: 45 },
  { street: 'Avenida Norte Miguel Arraes de Alencar', level: 3, position: [-8.03108, -34.89839], minutesAgo: 10 },
  { street: 'Rua do Hospício', level: 3, position: [-8.05844, -34.88323], minutesAgo: 28 },
  { street: 'Avenida Domingos Ferreira', level: 4, position: [-8.11826, -34.89698], minutesAgo: 37 },
  { street: 'Rua José de Alencar', level: 2, position: [-8.05947, -34.88776], minutesAgo: 55 },
];
