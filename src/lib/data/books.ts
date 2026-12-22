// The books on the room's shelf (Aditya's list, 2026-10-01), left to right. Spine
// colours follow well-known covers; sizes are in room units.
export interface Book {
	title: string;
	author: string;
	spine: string;
	/** The title band across the spine. */
	band: string;
	height: number;
	thickness: number;
	/** Cover image in static/books (from Open Library). */
	cover: string;
}

export const books: Book[] = [
	{
		title: 'The Godfather',
		cover: '/books/godfather.jpg',
		author: 'Mario Puzo',
		spine: '#1b1b1d',
		band: '#e8e2d4',
		height: 0.36,
		thickness: 0.07
	},
	{
		title: 'Around the World in 80 Days',
		cover: '/books/around-the-world.jpg',
		author: 'Jules Verne',
		spine: '#2e5e6e',
		band: '#d9b45a',
		height: 0.33,
		thickness: 0.05
	},
	{
		title: 'The Da Vinci Code',
		cover: '/books/da-vinci-code.jpg',
		author: 'Dan Brown',
		spine: '#6e2a1c',
		band: '#e3c27a',
		height: 0.38,
		thickness: 0.075
	},
	{
		title: 'Animal Farm',
		cover: '/books/animal-farm.jpg',
		author: 'George Orwell',
		spine: '#e07b39',
		band: '#f4efe2',
		height: 0.3,
		thickness: 0.035
	},
	{
		title: 'The Myth of Sisyphus',
		cover: '/books/myth-of-sisyphus.jpg',
		author: 'Albert Camus',
		spine: '#d9d4c7',
		band: '#2b2b2a',
		height: 0.32,
		thickness: 0.04
	},
	{
		title: 'The Killing Joke',
		cover: '/books/killing-joke.jpg',
		author: 'Alan Moore and Brian Bolland',
		spine: '#4b2f7a',
		band: '#7ab648',
		height: 0.41,
		thickness: 0.025
	},
	{
		title: "Kill Shot",
		cover: "https://covers.openlibrary.org/b/isbn/9781416586618-L.jpg",
		author: "Vince Flynn",
		spine: '#343b3d',
		band: '#d7c7a4',
		height: 0.37,
		thickness: 0.055
	},
	{
		title: "Killing Floor",
		cover: "https://covers.openlibrary.org/b/isbn/9780515141429-L.jpg",
		author: "Lee Child",
		spine: '#272b2e',
		band: '#c5bda7',
		height: 0.36,
		thickness: 0.055
	},
	{
		title: "The Time Machine",
		cover: "https://covers.openlibrary.org/b/isbn/9780141439976-L.jpg",
		author: "H. G. Wells",
		spine: '#705b43',
		band: '#e6d6b4',
		height: 0.33,
		thickness: 0.04
	},
	{
		title: "I, Robot",
		cover: "https://covers.openlibrary.org/b/isbn/9780553294385-L.jpg",
		author: "Isaac Asimov",
		spine: '#344d67',
		band: '#d7dce2',
		height: 0.35,
		thickness: 0.05
	},
	{
		title: "Goosebumps: Escape from HorrorLand",
		cover: "https://covers.openlibrary.org/b/isbn/9780590494497-L.jpg",
		author: "R. L. Stine",
		spine: '#31643b',
		band: '#f2b33a',
		height: 0.34,
		thickness: 0.045
	},
	{
		title: "Charlie and the Chocolate Factory",
		cover: "https://covers.openlibrary.org/b/isbn/9780141311906-L.jpg",
		author: "Roald Dahl",
		spine: '#744a82',
		band: '#f2d75d',
		height: 0.36,
		thickness: 0.045
	},
	{
		title: "Kidnapped",
		cover: "https://covers.openlibrary.org/b/isbn/9780140433327-L.jpg",
		author: "Robert Louis Stevenson",
		spine: '#775b3e',
		band: '#e5d4ae',
		height: 0.34,
		thickness: 0.045
	},
	{
		title: "The Five People You Meet in Heaven",
		cover: "https://covers.openlibrary.org/b/isbn/9780786868711-L.jpg",
		author: "Mitch Albom",
		spine: '#6d7770',
		band: '#e6e1d4',
		height: 0.35,
		thickness: 0.05
	},
	{
		title: "Percy Jackson and the Lightning Thief",
		cover: "https://covers.openlibrary.org/b/isbn/9780786838653-L.jpg",
		author: "Rick Riordan",
		spine: '#245d83',
		band: '#e7d6a2',
		height: 0.37,
		thickness: 0.05
	}
];
