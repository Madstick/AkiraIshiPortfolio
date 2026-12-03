"""Search titles, descriptions and keywords for the generated pages (home, Work, About, one page per work).
A title here replaces the page's <title> and share title; a description replaces the meta description; keywords go
into <meta name="keywords"> and the page's JSON-LD. Keep titles under ~65 characters and descriptions under ~160.
Words: collect / collected, never mint."""

ARTIST = ['Akira Ishi', 'generative art', 'generative artist', 'on-chain art', 'Bitcoin Ordinals', 'NFT art',
          'crypto art', 'code art', 'algorithmic art', 'digital art']

PAGES = {
    'home': dict(
        title='Akira Ishi | Generative Artist, Bitcoin Ordinals & On-chain NFT Art',
        desc='Akira Ishi is an anonymous generative artist writing code that maps what it is to be human: living, '
             'fully on-chain works on Bitcoin Ordinals, NFT collections and fine art prints.',
        keywords=ARTIST + ['Ordinals artist', 'Bitcoin NFT', 'inscriptions', 'creative coding', 'art prints']),
    'work': dict(
        title='Work | Akira Ishi: Generative & On-chain Art on Bitcoin Ordinals',
        desc='Every work by Akira Ishi, in three chapters: generative, interactive and fully on-chain pieces on '
             'Bitcoin Ordinals, Ethereum, Base, Tezos and Solana. One ongoing map of humanity.',
        keywords=ARTIST + ['NFT collections', 'Ethereum NFT', 'Tezos', 'fxhash', 'Solana NFT', 'Base']),
    'about': dict(
        title='About Akira Ishi | Anonymous Generative Artist, France',
        desc='Akira Ishi is an anonymous generative artist based in France, trained in art, graphic design and web '
             'development. Biography, collaborations, press and side projects.',
        keywords=ARTIST + ['artist biography', 'anonymous artist', 'French artist']),
}

WORKS = {
    'the-ossuary': dict(
        title='The Ossuary: 666 Decaying Faces on Bitcoin Ordinals | Akira Ishi',
        desc='666 generative human faces drawn in Matrix-style falling green code, fully on-chain on Bitcoin Ordinals. '
             'Each one decays block by block, from living face to skull. Memento mori NFT art.',
        keywords=['The Ossuary', 'decay art', 'decaying NFT', 'skull NFT', 'memento mori', 'Matrix code art',
                  'green code', 'death', 'Bitcoin Ordinals NFT', 'fully on-chain', 'dynamic NFT', 'generative faces',
                  'Bitcoin block clock', '666', 'crypt', 'ossuary']),
    'genesis': dict(
        title='Gen-esis: Generative Art About Birth (in development) | Akira Ishi',
        desc='Gen-esis is an interactive generative work about birth, in development. With The Ossuary it frames '
             'the project between two universal truths: we are born, and we die.',
        keywords=['Gen-esis', 'birth', 'interactive art', 'generative art', 'upcoming NFT', 'Bitcoin Ordinals']),
    'beaties': dict(
        title='Beaties: Generative Music NFT Band on Bitcoin Ordinals | Akira Ishi',
        desc='Nine pocket musicians that play forever: songs composed live in the browser from a Bitcoin block hash. '
             'Generative music and art on Bitcoin Ordinals, with an Ethereum version.',
        keywords=['Beaties', 'generative music', 'music NFT', 'on-chain music', 'chiptune', '90s handheld',
                  'Bitcoin Ordinals', 'Ethereum NFT', 'block hash']),
    'connecting': dict(
        title='Connecting: Living Generative System on Bitcoin | Akira Ishi',
        desc='An interactive particle network that breathes with the Bitcoin blockchain: faster when the mempool is '
             'congested, colours shifting with volume, reset at every block. On Bitcoin Ordinals.',
        keywords=['Connecting', 'blockchain data art', 'mempool', 'particle system', 'interactive art',
                  'Bitcoin Ordinals', 'real-time generative art']),
    'navigating-the-trenches': dict(
        title='Navigating the Trenches: Crypto Market Art on Ordinals | Akira Ishi',
        desc='A conceptual work on crowd psychology in crypto markets, euphoria and abandonment, built from '
             'recursive inscriptions under 4 KB on Bitcoin Ordinals.',
        keywords=['Navigating the Trenches', 'crypto market', 'crypto art', 'trading chart art', 'crowd psychology',
                  'recursive inscriptions', 'Bitcoin Ordinals', 'conceptual art']),
    'technosignatures': dict(
        title='Technosignatures: Retro Sci-Fi Generative Art on Ordinals | Akira Ishi',
        desc='Take your own snapshot of deep space and reveal alien structures. Interactive retro science-fiction '
             'generative art on Bitcoin Ordinals, 100 editions, with rare sat effects.',
        keywords=['Technosignatures', 'sci-fi art', 'space art', 'alien', 'retro futurism', 'interactive NFT',
                  'rare sats', 'Bitcoin Ordinals', 'Völker']),
    'four-seasons': dict(
        title='Four Seasons: Generative Art on Bitcoin Ordinals | Akira Ishi',
        desc='Abstract readings of spring, summer, autumn and winter built from Truchet tiles and Bauhaus shapes. '
             '128 interactive children of one parent inscription, fully on-chain on Bitcoin.',
        keywords=['Four Seasons', 'Truchet tiles', 'Bauhaus', 'abstract generative art', 'parent inscription',
                  'Bitcoin Ordinals', 'fully on-chain', 'nature']),
    'googly-rocks': dict(
        title='Googly Rocks: Rocks With Googly Eyes NFT on Base | Akira Ishi',
        desc='A collection of rocks with googly eyes, made with love, innocence and humour, on Base. The loss of '
             'innocence, told with stones that look back at you.',
        keywords=['Googly Rocks', 'googly eyes', 'rock NFT', 'Base NFT', 'humour', 'innocence', 'Zora']),
    'knights-of-the-round-table': dict(
        title='Knights of the Round Table: Minimal Generative Art | Akira Ishi',
        desc='Twelve minimalist pieces on depth, perception and distance, inspired by Arthurian legend and Celtic '
             'mythology: where the story behind every Akira Ishi work begins.',
        keywords=['Knights of the Round Table', 'Arthurian', 'Celtic mythology', 'minimalist art', 'generative art',
                  'Bitcoin Ordinals']),
    'dualithm': dict(
        title='Dualithm: Good and Evil in Generative Art (in development) | Akira Ishi',
        desc='Dualithm, in development: a generative work about the duality of humans, the never-ending battle of '
             'good and bad inside each of us, fought with every choice we make.',
        keywords=['Dualithm', 'duality', 'good and evil', 'generative art', 'upcoming NFT', 'Bitcoin Ordinals']),
    'fear': dict(
        title='Fear: Generative Art (in development) | Akira Ishi',
        desc='Fear, a generative work in development by Akira Ishi, part of Chapter II, The Expressions of Humanity.',
        keywords=['Fear', 'generative art', 'upcoming NFT', 'Bitcoin Ordinals']),
    'language': dict(
        title='Language: Generative Art (in development) | Akira Ishi',
        desc='Language, a generative work in development by Akira Ishi, part of Chapter II, The Expressions of Humanity.',
        keywords=['Language', 'generative art', 'upcoming NFT', 'Bitcoin Ordinals']),
    'jardin-algorithmique': dict(
        title='Jardin Algorithmique: Generative Art on Ethereum & Base | Akira Ishi',
        desc='200 curated generative pieces between nature and code, built from the symmetry groups of honeycombs '
             'and snowflakes. NFT collection on Ethereum and Base.',
        keywords=['Jardin Algorithmique', 'symmetry', 'wallpaper groups', 'Ethereum NFT', 'Base NFT', 'nature']),
    'comics-extracts': dict(
        title='Comics Extracts: Generative Comic Art on Polkadot | Akira Ishi',
        desc='The emotional language of comic books, panels, speed lines and onomatopoeia, taken apart into '
             'generative art on Polkadot.',
        keywords=['Comics Extracts', 'comic art', 'pop art', 'Polkadot NFT']),
    'aodach': dict(
        title='Aodach: Celtic Generative Art on Arbitrum | Akira Ishi',
        desc='69 generative pieces rooted in Celtic heritage, a tribute to the artist\'s grandmother: ancestral '
             'motifs as memory and continuity, on Arbitrum.',
        keywords=['Aodach', 'Celtic art', 'Celtic patterns', 'Arbitrum NFT', 'memory']),
    'whats-the-point': dict(
        title="What's the point.: Ellipse-only Generative Art on fxhash | Akira Ishi",
        desc="Generative art built entirely from ellipses: build your own piece, then zoom in to its fine detail. "
             "On Tezos, fxhash.",
        keywords=["What's the point.", 'fxhash', 'Tezos NFT', 'ellipses', 'constraint art']),
    'tezos-curated-works': dict(
        title='Tezos Curated Works: Generative Art Selection | Akira Ishi',
        desc='Hand-picked generative outputs on Tezos: simple rules and strict constraints, with results far richer '
             'than the rules suggest.',
        keywords=['Tezos NFT', 'fxhash', 'curated generative art']),
    'songe-d-un-soir': dict(
        title="Songe d'un soir: Generative Art and a Poem on fxhash | Akira Ishi",
        desc="A generative piece made in a dark period, with a bilingual poem about dreams, reality and the fear of "
             "losing someone. On Ethereum, fxhash.",
        keywords=["Songe d'un soir", 'poetry', 'fxhash', 'Ethereum NFT', 'dreams']),
    'art-on-solana': dict(
        title='Art on Solana: Moiré & Optical Illusion Art | Akira Ishi',
        desc='Moiré patterns and optical illusions in code: geometry and fine lines that seem to shimmer and shift. '
             'On Solana, Exchange Art.',
        keywords=['op art', 'moiré', 'optical illusion', 'Solana NFT', 'Exchange Art']),
}
