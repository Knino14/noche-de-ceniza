// Map definitions. Coordinates in metres, origin at the centre; +x east, +z south.
// box: [x, z, width(x), depth(z), height, texture, kind?]
// fires: burning oil drums [x, z]; solid, and the first to receive real lights
// windows sit on the perimeter: side n/s/e/w and the offset along that wall.
export const MAPS = {
  pueblo: {
    name: 'Pueblo', desc: 'Calle principal partida por la lava.', half: 26, floor: 'asphalt', fog: 0x1a0e0a, wall: 'brick',
    spawn: [0, 8, 0],
    boxes: [
      [-15, -14, 12, 9, 6, 'brick'], [15, -14, 12, 9, 6, 'siding'], [-16, 13, 10, 10, 5, 'siding'], [16, 14, 10, 8, 6, 'brick'],
      [-6, -2, 1.2, 1.2, 4, 'metal'], [6, -2, 1.2, 1.2, 4, 'metal'], [-4, 17, 4.4, 2, 1.5, 'bus', 'car'], [7, -19, 2, 4.4, 1.5, 'bus', 'car'],
      [0, -22, 6, 1, 1.1, 'concrete'], [-24, 0, 1.5, 5, 1.2, 'wood'], [22.5, 1, 2.5, 2.5, 1.3, 'wood'],
    ],
    lava: [[0, -2, 7, 5], [-8, 23, 5, 3]],
    windows: [['n', -4], ['n', 6], ['s', 5], ['s', -14], ['e', -4], ['e', 6], ['w', -5], ['w', 5]],
    wallbuys: [['olympia', -8.9, -12, 'e'], ['m14', 8.9, -13, 'w'], ['mp5', -10.9, 12, 'e'], ['ak74u', 10.9, 14, 'w']],
    perks: [['titan', -15, -8.7, 's'], ['presti', 15, -8.7, 's'], ['doble', -16, 7.2, 'n'], ['reanim', 3, 10.5, 'n']],
    upgrade: [16, 9.2, 'n'],
    boxSpots: [[-22, -22, 0], [22, -6, 1.57], [0, 23.5, 3.14]],
    fires: [[-11.4, -8.8], [12.3, 9.3]],
  },
  granja: {
    name: 'Granja', desc: 'Un granero, un silo y campo abierto.', half: 28, floor: 'dirt', fog: 0x140f0c, wall: 'wood',
    spawn: [0, 0, 0],
    boxes: [
      [-14, -13, 13, 10, 8, 'barn'], [15, -15, 9, 8, 5, 'siding'], [17, 12, 5, 5, 11, 'metal', 'silo'], [-17, 14, 8, 6, 4, 'wood'],
      [-3, 12, 5, 1.6, 1.2, 'wood'], [5, -3, 1.6, 5, 1.2, 'wood'], [-8, 2, 2.2, 2.2, 1.6, 'wood'], [8, 20, 4.4, 2.2, 1.6, 'metal', 'car'],
      [-25, -2, 1, 8, 1.2, 'wood'], [3, -24, 8, 1, 1.2, 'wood'], [24, 0, 2, 2, 1.4, 'wood'],
    ],
    lava: [[6, 6, 5, 4], [-22, 24, 6, 3], [24, -24, 4, 4]],
    windows: [['n', -2], ['n', 10], ['s', -10], ['s', 14], ['e', -6], ['e', 5], ['w', -9], ['w', 7]],
    wallbuys: [['olympia', -7.4, -12, 'e'], ['m14', 10.4, -15, 'w'], ['mp5', -12.9, 14, 'e'], ['ak74u', 14.4, 12, 'w']],
    perks: [['titan', -14, -7.2, 's'], ['presti', 15, -10.2, 's'], ['doble', -17, 10.2, 'n'], ['reanim', -8, 3.9, 's']],
    upgrade: [17, 8.7, 'n'],
    boxSpots: [[-24, -24, 0], [0, -20, 0], [24, 22, 1.57]],
    fires: [[-9.4, -7.3], [-13.8, 10.3]],
  },
  deposito: {
    name: 'Depósito', desc: 'Estación de autobuses: corto y brutal.', half: 20, floor: 'concrete', fog: 0x101016, wall: 'concrete',
    spawn: [0, 4, 0],
    boxes: [
      [-3, -6, 11, 2.8, 3, 'bus', 'bus'], [-11, 9, 8, 7, 5, 'brick'], [12, -11, 7, 8, 5, 'siding'],
      [8, 4, 1, 1, 4.5, 'concrete'], [8, 12, 1, 1, 4.5, 'concrete'], [0, 12, 1, 1, 4.5, 'concrete'],
      [14, 9, 4.4, 2.1, 1.5, 'bus', 'car'], [-15, -8, 2.4, 2.4, 1.3, 'wood'], [-16, -15, 5, 1.5, 1.2, 'metal'], [3, 17.5, 6, 1, 1.1, 'concrete'],
    ],
    lava: [[-10, -14, 5, 3.5], [17, 0, 2.5, 4]],
    windows: [['n', -4], ['n', 4], ['s', -6], ['s', 12], ['e', -4], ['e', 14], ['w', -2]],
    wallbuys: [['olympia', -6.9, 9, 'e'], ['m14', 8.4, -11, 'w'], ['mp5', -3, -4.5, 's'], ['ak74u', -11, 5.4, 'n']],
    perks: [['titan', 12, -6.2, 's'], ['presti', -19, 2, 'e'], ['doble', 19, -3, 'w'], ['reanim', -2, 18.7, 'n']],
    upgrade: [-11, 13.2, 's'],
    boxSpots: [[17, 17, 3.9], [-17, 17.5, 3.14], [3, -17.5, 0]],
    fires: [[-13.8, 4.8], [14.7, -6.3]],
  },
};
