// The story talks to the person ("your 2026"). These are the words the person
// says to everybody else, so all of them are about "me". `post` goes with the
// link right under it.
export default {
  graph: {
    title: { en: "This is\nmy 2026", pt: "Esse é\no meu 2026" },
    text: {
      en: "Green on {green} of {days} days.",
      pt: "Verde em {green} dos {days} dias.",
    },
    post: {
      en: "I was green on {green} of {days} days this year. All of them are here, one little square each:",
      pt: "Fiquei verde em {green} dos {days} dias do ano. Tá tudo aqui, um quadradinho por dia:",
    },
  },
  number: {
    title: { en: "contributions\nin 2026", pt: "contribuições\nem 2026" },
    daily: {
      en: "That’s {pace} a day, Sundays included.",
      pt: "Dá {pace} por dia, contando domingo.",
    },
    slowly: {
      en: "One every {pace} days, no rush.",
      pt: "Uma a cada {pace} dias, sem pressa.",
    },
    none: {
      en: "Nothing public. No further comment.",
      pt: "Nada público. Sem mais comentários.",
    },
    post: {
      en: "{total} contributions on GitHub in 2026. How many did you get?",
      pt: "{total} contribuições no GitHub em 2026. E tu, quantas fez?",
    },
    postNone: {
      en: "My public 2026 on GitHub: zero. No further comment.",
      pt: "Meu 2026 público no GitHub: zero. Sem mais comentários.",
    },
  },
  weekday: {
    title: { en: "My day\nis {day}", pt: "Meu dia é\n{day}" },
    text: {
      en: "{count} contributions, more than on any other.",
      pt: "{count} contribuições, mais que em qualquer outro.",
    },
    post: {
      en: "{day} is when I get things done: {count} contributions in 2026. Which day is yours?",
      pt: "Meu dia é {day}: {count} contribuições em 2026. Qual é o teu?",
    },
  },
  biggest: {
    title: { en: "My biggest\nday", pt: "Meu maior\ndia" },
    face: { en: "contributions", pt: "contribuições" },
    text: {
      en: "It was {date}. A normal day of mine has {normal}.",
      pt: "Foi em {date}. Um dia normal meu tem {normal}.",
    },
    post: {
      en: "On {date} I made {count} contributions in a single day. A normal one has {normal}.",
      pt: "Em {date} eu fiz {count} contribuições num dia só. Um dia normal meu tem {normal}.",
    },
  },
  streak: {
    title: { en: "{days} days\nin a row", pt: "{days} dias\nseguidos" },
    text: {
      en: "From {first} to {last}, without missing one.",
      pt: "De {first} a {last}, sem falhar nenhum.",
    },
    post: {
      en: "{days} days in a row on GitHub, from {first} to {last}. Beat that.",
      pt: "{days} dias seguidos no GitHub, de {first} a {last}. Quero ver tu ganhar.",
    },
    textAlive: {
      en: "Since {first}, and still going.",
      pt: "Desde {first}, e ainda não parei.",
    },
    postAlive: {
      en: "{days} days in a row on GitHub, and still going. Beat that.",
      pt: "{days} dias seguidos no GitHub, e ainda não parei. Quero ver tu ganhar.",
    },
  },
  language: {
    text: { en: "My number 1 of 2026.", pt: "Minha número 1 de 2026." },
    face: { en: "of my public commits", pt: "dos meus commits públicos" },
    post: {
      en: "{language} got {share} of my public commits in 2026. What’s your number 1?",
      pt: "{language} levou {share} dos meus commits públicos em 2026. Qual é a tua número 1?",
    },
  },
  age: {
    title: { en: "years old,\nmy code", pt: "anos tem\no meu código" },
    text: {
      en: "That’s the average age of the languages I write.",
      pt: "É a idade média das linguagens que eu escrevo.",
    },
    post: {
      en: "I worked out the average age of the languages I write: {age} years. How old is your code?",
      pt: "Fiz a média de idade das linguagens que eu escrevo: {age} anos. Quantos anos tem o teu código?",
    },
  },
  projects: {
    text: {
      en: "{commits} of my commits went here.",
      pt: "{commits} commits meus foram pra cá.",
    },
    post: {
      en: "{repo} took my 2026: {commits} commits. Where did your year go?",
      pt: "{repo} levou meu 2026: {commits} commits. E o teu ano, foi pra onde?",
    },
  },
  night: {
    text: {
      en: "My latest commit of the year.",
      pt: "Meu commit mais tarde do ano.",
    },
    post: {
      en: "My latest commit of 2026: {time}. How late did you go?",
      pt: "Meu commit mais tarde de 2026: {time}. E tu, já foi até que horas?",
    },
  },
  word: {
    title: { en: "my word\nof 2026", pt: "minha palavra\nde 2026" },
    text: {
      en: "It’s in {count} of my commits.",
      pt: "Tá em {count} dos meus commits.",
    },
    post: {
      en: "My word of 2026 is “{word}”. It’s in {count} of my commits. What’s yours?",
      pt: "Minha palavra de 2026 é “{word}”. Tá em {count} dos meus commits. Qual é a tua?",
    },
  },
  feat: {
    title: { en: "feat.\n{name}", pt: "feat.\n{name}" },
    text: {
      en: "Signed {count} of my commits.",
      pt: "Assinou {count} dos meus commits.",
    },
    post: {
      en: "My 2026 on GitHub, feat. {name}. We signed {count} commits together. Who’s yours?",
      pt: "Meu 2026 no GitHub, feat. {name}. A gente assinou {count} commits junto. Quem é o teu?",
    },
  },
  card: {
    title: { en: "My 2026\non GitHub", pt: "Meu 2026\nno GitHub" },
    post: {
      en: "My 2026 on GitHub, all on one card. Show me yours:",
      pt: "Meu 2026 no GitHub, tudo num card só. Me mostra o teu:",
    },
  },
  link: {
    title: {
      en: "@{handle}’s 2026 on GitHub",
      pt: "O 2026 de @{handle} no GitHub",
    },
    description: {
      en: "The whole year in little squares, one per day. Press play, then do yours.",
      pt: "O ano inteiro em quadradinhos, um por dia. Dá o play e depois faz o teu.",
    },
    contributions: { en: "contributions in 2026", pt: "contribuições em 2026" },
    quiet: { en: "one little square per day", pt: "um quadradinho por dia" },
    yours: {
      en: "Type your GitHub handle, see your year",
      pt: "Digita teu handle do GitHub e vê teu ano",
    },
  },
  button: {
    share: { en: "Share", pt: "Compartilhar" },
    more: { en: "More ways to share", pt: "Mais jeitos de compartilhar" },
  },
  panel: {
    name: { en: "Share this picture", pt: "Compartilhar essa imagem" },
    picture: { en: "The picture: {title}", pt: "A imagem: {title}" },
    close: { en: "Close", pt: "Fechar" },
    save: { en: "Save image", pt: "Salvar imagem" },
    saved: { en: "Saved", pt: "Salva" },
    copy: { en: "Copy image", pt: "Copiar imagem" },
    copied: { en: "Copied", pt: "Copiada" },
    link: { en: "Copy link", pt: "Copiar link" },
    linked: { en: "Copied", pt: "Copiado" },
    on: { en: "Post on {app}", pt: "Postar no {app}" },
    send: { en: "Send on WhatsApp", pt: "Mandar no WhatsApp" },
    paste: {
      en: "LinkedIn only takes the link, so your text is copied. Paste it in the post.",
      pt: "O LinkedIn só aceita o link, então teu texto já tá copiado. É só colar no post.",
    },
    phone: {
      en: "Want it in your Stories? Point your phone’s camera here.",
      pt: "Quer nos Stories? Aponta a câmera do celular pra cá.",
    },
    failed: {
      en: "Your browser didn’t let me copy. Save the image: your link is on it.",
      pt: "Teu navegador não deixou copiar. Salva a imagem: teu link tá nela.",
    },
  },
};
