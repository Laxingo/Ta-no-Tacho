const r = (
    id,
    title,
    description,
    prepTime,
    servings,
    categories,
    restrictions,
    ingredients,
    steps
) => ({
    id,
    authorId: "demo",
    title,
    description,
    prepTime,
    servings,
    categories,
    restrictions,
    ingredients: ingredients.map(([name, quantity, unit]) => ({ name, quantity, unit })),
    steps
});
export const demoRecipes = [
    r(
        "demo-1",
        "Salada mediterrânica de grão",
        "Grão, tomate, pepino e um pouco de feta. Fresca, pronta em poucos minutos e perfeita para levar.",
        20,
        2,
        ["Saladas"],
        ["vegetariano"],
        [
            ["Grão-de-bico", 250, "g"],
            ["Tomate", 150, "g"],
            ["Pepino", 1, "un"],
            ["Queijo feta", 80, "g"],
            ["Azeite", 20, "ml"]
        ],
        [
            "Lava os legumes e corta-os em pedaços.",
            "Escorre o grão e junta todos os ingredientes numa taça.",
            "Tempera com azeite, limão e pimenta."
        ]
    ),
    r(
        "demo-2",
        "Massa com pesto e tomate",
        "Uma massa bem simples com manjericão, tomate e parmesão. Ideal para um jantar sem complicações.",
        25,
        2,
        ["Massas"],
        ["vegetariano"],
        [
            ["Massa", 180, "g"],
            ["Tomate", 150, "g"],
            ["Pesto", 60, "g"],
            ["Parmesão", 30, "g"]
        ],
        [
            "Coze a massa em água com sal.",
            "Mistura o pesto com um pouco da água da cozedura.",
            "Junta o tomate e o parmesão."
        ]
    ),
    r(
        "demo-3",
        "Sopa de cenoura e gengibre",
        "Uma sopa aveludada e reconfortante para os dias mais frios.",
        40,
        4,
        ["Sopas"],
        ["vegan", "sem glúten"],
        [
            ["Cenoura", 600, "g"],
            ["Batata", 200, "g"],
            ["Cebola", 1, "un"],
            ["Gengibre", 10, "g"],
            ["Água", 1, "l"]
        ],
        [
            "Descasca e corta os legumes.",
            "Coze tudo até estar macio.",
            "Tritura e ajusta o tempero."
        ]
    ),
    r(
        "demo-4",
        "Arroz de legumes no forno",
        "Legumes coloridos, arroz e ervas aromáticas num tabuleiro só.",
        45,
        4,
        ["Pratos principais"],
        ["vegan", "sem glúten"],
        [
            ["Arroz", 300, "g"],
            ["Cenoura", 150, "g"],
            ["Pimento vermelho", 1, "un"],
            ["Curgete", 1, "un"],
            ["Azeite", 30, "ml"]
        ],
        [
            "Corta os legumes e mistura com o arroz.",
            "Adiciona água, tempera e leva ao forno a 190 °C.",
            "Deixa repousar antes de servir."
        ]
    ),
    r(
        "demo-5",
        "Ovos no tacho com tomate",
        "Ovos escalfados em molho de tomate, com ervas frescas.",
        30,
        2,
        ["Pratos principais", "Um só tacho"],
        ["vegetariano"],
        [
            ["Ovos", 4, "un"],
            ["Tomate", 400, "g"],
            ["Cebola", 1, "un"],
            ["Azeite", 20, "ml"]
        ],
        [
            "Refoga a cebola em azeite.",
            "Adiciona o tomate e deixa apurar.",
            "Abre pequenas covas, coloca os ovos e tapa até cozer."
        ]
    ),
    r(
        "demo-6",
        "Papas de aveia com maçã",
        "Aveia cremosa, maçã e canela para começar bem a manhã.",
        15,
        2,
        ["Pequenos-almoços"],
        ["vegetariano"],
        [
            ["Aveia", 100, "g"],
            ["Maçã", 1, "un"],
            ["Leite", 300, "ml"],
            ["Canela", 2, "g"]
        ],
        [
            "Aquece o leite com a aveia.",
            "Deixa cozinhar em lume brando.",
            "Junta a maçã cortada e a canela."
        ]
    )
];
