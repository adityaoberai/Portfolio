// The two end cases face outwards. The titles between them are spine-out.
// All editions are for PC except Breath of the Wild on Nintendo Switch.
export const games = [
	{ id: 'vice-city', title: 'Grand Theft Auto: Vice City', spine: '#cf3980', platform: 'PC' },
	{ id: 'black-ops', title: 'Call of Duty: Black Ops', spine: '#292525', platform: 'PC' },
	{
		id: 'most-wanted',
		title: 'Need for Speed: Most Wanted',
		spine: '#84664b',
		platform: 'PC',
		edition: '2005'
	},
	{ id: 'burnout', title: 'Burnout Paradise', spine: '#da542d', platform: 'PC' },
	{ id: 'portal-2', title: 'Portal 2', spine: '#387da8', platform: 'PC' },
	{ id: 'life-is-strange', title: 'Life is Strange', spine: '#b96172', platform: 'PC' },
	{ id: 'arkham-city', title: 'Batman: Arkham City', spine: '#343c4c', platform: 'PC' },
	{ id: 'quantum-break', title: 'Quantum Break', spine: '#36828b', platform: 'PC' },
	{ id: 'assassins-creed-2', title: 'Assassin’s Creed II', spine: '#94302f', platform: 'PC' },
	{ id: 'fifa-14', title: 'FIFA 14', spine: '#317048', platform: 'PC' },
	{ id: 'la-noire', title: 'L.A. Noire', spine: '#31334c', platform: 'PC' },
	{ id: 'saboteur', title: 'The Saboteur', spine: '#b32833', platform: 'PC' },
	{
		id: 'breath-of-the-wild',
		title: 'The Legend of Zelda: Breath of the Wild',
		spine: '#d91f29',
		platform: 'Nintendo Switch'
	}
];

export const gameSpines = games.slice(1, -1);
export const gameCover = (id: string) => `/games/${id}.svg`;
