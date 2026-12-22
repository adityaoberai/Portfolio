// The first PC case and the Switch cases face out. The remaining PC games show their spines.
export const games = [
	{
		id: 'vice-city',
		note: 'A drive down Ocean Beach can last an entire radio show. The stations give the city a voice of its own.',
		title: 'Grand Theft Auto: Vice City',
		spine: '#cf3980',
		platform: 'PC'
	},
	{
		id: 'black-ops',
		note: 'An interrogation room pulls a string of Cold War missions together. Watch what happens each time the numbers return.',
		title: 'Call of Duty: Black Ops',
		spine: '#292525',
		platform: 'PC'
	},
	{
		id: 'most-wanted',
		note: 'Work your way up the Blacklist in Rockport. The pursuit can carry on long after you cross the finish line.',
		title: 'Need for Speed: Most Wanted',
		spine: '#84664b',
		platform: 'PC',
		edition: '2005'
	},
	{
		id: 'burnout',
		note: 'Pull up at a traffic light and spin the wheels to start a race. How you get across Paradise City is up to you.',
		title: 'Burnout Paradise',
		spine: '#da542d',
		platform: 'PC'
	},
	{
		id: 'portal-2',
		note: 'Two holes in the wall can turn a long fall into a flying leap. Try thinking about where you’ll come out sideways.',
		title: 'Portal 2',
		spine: '#387da8',
		platform: 'PC'
	},
	{
		id: 'life-is-strange',
		note: 'Rewind a conversation and try a different answer. Some of the hardest decisions come after you know both outcomes.',
		title: 'Life is Strange',
		spine: '#b96172',
		platform: 'PC'
	},
	{
		id: 'arkham-city',
		note: 'From a rooftop, the prison district becomes a tangle of glide paths, clues and distant voices.',
		title: 'Batman: Arkham City',
		spine: '#343c4c',
		platform: 'PC'
	},
	{
		id: 'quantum-break',
		note: 'A fracture in time leaves pieces of the world suspended mid-disaster. Live-action episodes follow the effects of your decisions.',
		title: 'Quantum Break',
		spine: '#36828b',
		platform: 'PC'
	},
	{
		id: 'fifa-14',
		note: 'Momentum matters. A heavy touch or a badly timed turn can give the defence just enough time to catch up.',
		title: 'FIFA 14',
		spine: '#317048',
		platform: 'PC'
	},
	{
		id: 'la-noire',
		note: 'Listen to a witness, watch their expression and check the notebook. A single piece of evidence can change the interview.',
		title: 'L.A. Noire',
		spine: '#31334c',
		platform: 'PC'
	},
	{
		id: 'saboteur',
		note: 'Occupied Paris appears in black and white with flashes of red. Colour returns one neighbourhood at a time.',
		title: 'The Saboteur',
		spine: '#b32833',
		platform: 'PC'
	},
	{
		id: 'ezio-collection',
		note: 'Follow Ezio from Florence to Rome and Constantinople through Assassin’s Creed II, Brotherhood and Revelations.',
		title: 'Assassin’s Creed: The Ezio Collection',
		spine: '#d91f29',
		platform: 'Nintendo Switch'
	},
	{
		id: 'breath-of-the-wild',
		note: 'Pick a peak on the horizon and set out for it. Weather, stamina and whatever you find along the way shape the journey.',
		title: 'The Legend of Zelda: Breath of the Wild',
		spine: '#d91f29',
		platform: 'Nintendo Switch'
	},
	{
		id: 'pokemon-legends-arceus',
		note: 'Explore the Hisui region, study wild Pokémon and help build the first Pokédex in a much earlier era.',
		title: 'Pokémon Legends: Arceus',
		spine: '#9d302c',
		platform: 'Nintendo Switch'
	}
];

export const gameSpines = games.slice(1).filter((game) => game.platform === 'PC');
export const switchCases = games.filter((game) => game.platform === 'Nintendo Switch');
export const gameCover = (id: string) =>
	id === 'pokemon-legends-arceus'
		? 'https://cdn11.bigcommerce.com/s-ymgqt/images/stencil/1000w/products/50913/52668/arceus-3__55361.1683216270.jpg?c=2'
		: `/games/${id}.webp`;
