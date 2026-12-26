/*
  CATÁLOGO DE MOCHI EXPRESS
  Este es el único archivo que necesitas editar para cambiar productos y precios.

  id:       nombre corto sin espacios ni acentos. La foto va en img/productos/<id>.webp
  nombre:   como se ve en la web
  precio:   como se ve en la etiqueta
  unidad:   opcional, por ejemplo "por unidad"
  nuevo:    true para mostrarlo en "Recién llegados"
  agotado:  true para marcarlo como agotado
  nota:     opcional, un aviso corto en la ficha
*/

/* Número que recibe los pedidos: código de país y número, sin + ni espacios */
window.WHATSAPP = "584129740018";

window.CATALOGO = [
  {
    id: "ramen",
    nombre: "Ramen",
    texto: "Cremosos, en sopa y salteados.",
    productos: [
      { id: "buldak-carbonara", nombre: "Buldak Carbonara", marca: "Samyang", precio: "$7" },
      { id: "buldak-original", nombre: "Buldak Original", marca: "Samyang", precio: "$7" },
      { id: "shin-ramyun", nombre: "Shin Ramyun", marca: "Nongshim", precio: "$6" },
      { id: "chapaghetti", nombre: "Chapaghetti", marca: "Nongshim", precio: "$5", nuevo: true },
      { id: "arih-black-pepper", nombre: "Arih Black Pepper Tteokbokki", marca: "Arih", precio: "$8" },
      { id: "arih-gochujang-butter", nombre: "Arih Gochujang Butter", marca: "Arih", precio: "$8" },
      { id: "arih-vongole", nombre: "Arih Vongole", marca: "Arih", precio: "$8" },
      { id: "arih-spicy-seaweed", nombre: "Arih Spicy Seaweed", marca: "Arih", precio: "$8" },
      { id: "buldak-4-quesos", nombre: "Buldak 4 Quesos", marca: "Samyang", precio: "$7" },
      { id: "buldak-cream-carbonara", nombre: "Buldak Cream Carbonara", marca: "Samyang", precio: "$7", nuevo: true }
    ]
  },
  {
    id: "tteokbokki",
    nombre: "Tteokbokki",
    texto: "Pastelitos de arroz picantes y cremosos, con toques dulces y salados.",
    productos: [
      { id: "yopokki-sweet-spicy", nombre: "Yopokki Sweet & Spicy", marca: "Yopokki", precio: "$13" },
      { id: "yopokki-queso", nombre: "Yopokki de Queso", marca: "Yopokki", precio: "$13", agotado: true },
      { id: "tteokbokki-gochujang", nombre: "Tteokbokki Gochujang", marca: "O'Food", precio: "$11" },
      { id: "tteokbokki-rose", nombre: "Tteokbokki Rosé", marca: "Bibigo", precio: "$10", nuevo: true }
    ]
  },
  {
    id: "bebidas",
    nombre: "Bebidas",
    texto: "Dulces, cremosas y refrescantes.",
    productos: [
      { id: "leche-banana", nombre: "Leche de Banana", marca: "Binggrae", precio: "$5" },
      { id: "leche-fresa", nombre: "Leche de Fresa", marca: "Binggrae", precio: "$5" },
      { id: "leche-cafe", nombre: "Leche de Café", marca: "Binggrae", precio: "$5" },
      { id: "yogovera-fresa", nombre: "Yogo Vera de Fresa", marca: "Yogo Vera", precio: "$5" },
      { id: "soju", nombre: "Soju de Fresa", marca: "Jinro", precio: "$10", nuevo: true, nota: "Bebida alcohólica. Solo para mayores de 18 años." }
    ]
  },
  {
    id: "snacks",
    nombre: "Snacks",
    texto: "Crujientes, dulces, salados y adictivos.",
    productos: [
      { id: "choco-pie", nombre: "Choco Pie", marca: "Orion", precio: "$2.50", unidad: "por caja de 12" },
      { id: "pepero-crunchy", nombre: "Pepero Crunchy", marca: "Lotte", precio: "$6" },
      { id: "pepero-white-cookie", nombre: "Pepero White Cookie", marca: "Lotte", precio: "$12" },
      { id: "alga-marina", nombre: "Snack de alga marina", marca: "Bibigo", precio: "$3", unidad: "por unidad" },
      { id: "kopiko-cappuccino", nombre: "Kopiko Cappuccino", marca: "Kopiko", precio: "$2", unidad: "por 5 caramelos" },
      { id: "kopiko-original", nombre: "Kopiko Original", marca: "Kopiko", precio: "$2", unidad: "por 5 caramelos" },
      { id: "salsa-buldak", nombre: "Salsa Buldak Carbonara", marca: "Samyang", precio: "$0.50", unidad: "por sobre" }
    ]
  }
];
