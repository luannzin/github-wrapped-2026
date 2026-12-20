// The story talks to the person ("your 2026"). These are the words the person
// says to everybody else, so all of them are about "me". `post` goes with the
// link right under it.
export default {
  number: {
    title: { en: "contributions\nin 2026", pt: "contribuições\nem 2026" },
    one: { en: "contribution\nin 2026", pt: "contribuição\nem 2026" },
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
      pt: "Nada público. Sem comentários.",
    },
    more: {
      en: "{percent} more than this time last year.",
      pt: "{percent} a mais que nessa época do ano passado.",
    },
    post: {
      en: "{total} contributions on GitHub in 2026. How many did you get?",
      pt: "{total} contribuições no GitHub em 2026. E tu, quantas fez?",
    },
    postOne: {
      en: "1 contribution on GitHub in 2026. How many did you get?",
      pt: "1 contribuição no GitHub em 2026. E tu, quantas fez?",
    },
    postMore: {
      en: "{total} contributions on GitHub in 2026, {percent} more than this time last year. How many did you get?",
      pt: "{total} contribuições no GitHub em 2026, {percent} a mais que nessa época do ano passado. E tu, quantas fez?",
    },
    postNone: {
      en: "My public 2026 on GitHub: zero. No further comment.",
      pt: "Meu 2026 público no GitHub: zero. Sem comentários.",
    },
  },
  weekday: {
    title: {
      en: "On {day}s\nI’m unstoppable",
      pt: "{day}\nninguém me segura",
    },
    text: {
      en: "{count} contributions.",
      pt: "{count} contribuições.",
    },
    post: {
      en: "{day} is when I get things done: {count} contributions in 2026. Which day is yours?",
      pt: "Meu dia é {day}: {count} contribuições em 2026. Qual é o seu?",
    },
  },
  biggest: {
    title: { en: "The day I\nwent too far", pt: "O dia que\neu exagerei" },
    face: { en: "contributions", pt: "contribuições" },
    text: {
      en: "{date} was worth {times} normal days.",
      pt: "{date} valeu por {times} dias normais.",
    },
    post: {
      en: "On {date} I went too far: {count} contributions, worth {times} of my normal days. When was yours?",
      pt: "Em {date} eu exagerei: {count} contribuições num dia só, o mesmo que {times} dias normais. E o seu, quando foi?",
    },
  },
  streak: {
    title: { en: "{days}\ndays\nin a row", pt: "{days}\ndias\nseguidos" },
    text: {
      en: "From {first} to {last}.",
      pt: "De {first} a {last}.",
    },
    post: {
      en: "{days} days in a row on GitHub, from {first} to {last}. Beat that.",
      pt: "{days} dias seguidos no GitHub, de {first} a {last}. Quero ver tu passar disso.",
    },
    textAlive: {
      en: "Since {first}, and still going.",
      pt: "Desde {first}, e ainda não parei.",
    },
    postAlive: {
      en: "{days} days in a row on GitHub, and still going. Beat that.",
      pt: "{days} dias seguidos no GitHub, e ainda não parei. Quero ver tu passar disso.",
    },
  },
  language: {
    title: { en: "I speak\n{language}", pt: "Eu falo\n{language}" },
    text: {
      en: "{second} had to settle for {share}.",
      pt: "{second} que lute, com {share}.",
    },
    face: { en: "of my public commits", pt: "dos meus commits públicos" },
    post: {
      en: "{language} got {share} of my public commits in 2026. What’s your number 1?",
      pt: "{language} levou {share} dos meus commits públicos em 2026. Qual é a sua número 1?",
    },
  },
  age: {
    title: {
      en: "My code is\n{age} years old",
      pt: "Meu código\ntem {age} anos",
    },
    // after the joke of the story: "Old enough to vote."
    text: {
      en: "It’s the average age of my languages.",
      pt: "É a idade média das minhas linguagens.",
    },
    post: {
      en: "The languages I write are {age} years old on average. How old is your code?",
      pt: "As linguagens que eu escrevo têm, em média, {age} anos. Quantos anos tem o seu código?",
    },
  },
  projects: {
    // over the name, small
    title: { en: "My favorite child", pt: "Meu xodó" },
    text: {
      en: "{commits} commits, more than any other.",
      pt: "{commits} commits, mais que qualquer outro.",
    },
    // when all of them came in the month it took the lead
    sudden: {
      en: "Showed up in {month} and won the year: {commits} commits.",
      pt: "Chegou em {month} e ganhou o ano: {commits} commits.",
    },
    post: {
      en: "{repo} was my project of the year: {commits} commits. What was yours?",
      pt: "{repo} foi meu projeto do ano: {commits} commits. Qual foi o seu?",
    },
    // only for one with more than half of all the commits
    took: {
      en: "Took my 2026: {commits} commits.",
      pt: "Levou meu 2026: {commits} commits.",
    },
    postTook: {
      en: "{repo} took my 2026: {commits} commits. Where did your year go?",
      pt: "{repo} levou meu 2026: {commits} commits. E o seu ano, foi pra onde?",
    },
  },
  night: {
    text: {
      en: "And there I was, committing to {repo}.",
      pt: "E eu lá, commitando no {repo}.",
    },
    post: {
      en: "{time} {when}, and I was still committing. How late were you up?",
      pt: "{time} {when} e eu commitando. E tu, ficou até que horas?",
    },
  },
  word: {
    title: { en: "My word\nof 2026", pt: "Minha palavra\nde 2026" },
    text: { en: "It’s in {commits}.", pt: "Tá em {commits}." },
    post: {
      en: "My word of 2026 is “{word}”. It’s in {commits}. What’s yours?",
      pt: "Minha palavra de 2026 é “{word}”. Tá em {commits}. Qual é a sua?",
    },
  },
  feat: {
    text: { en: "Signed {commits}.", pt: "Assinou {commits}." },
    post: {
      en: "My 2026 on GitHub, feat. {name}, who signed {commits}. Who’s on yours?",
      pt: "Meu 2026 no GitHub, feat. {name}, que assinou {commits}. E o seu ano, feat. quem?",
    },
  },
  // the {commits} above: all of them counted, or how often in the ones read
  counted: { en: "{count} of my commits", pt: "{count} dos meus commits" },
  often: {
    en: "about 1\u00a0in\u00a0{of} of my commits",
    pt: "mais ou menos 1\u00a0de\u00a0cada\u00a0{of} commits meus",
  },
  pack: {
    // said of the project on the card in front
    title: {
      ghost: { en: "I ghosted\nthis one", pt: "Dei ghosting\nnesse projeto" },
      cat: { en: "This one comes\nand goes", pt: "Esse some\ne volta" },
      chick: { en: "My newborn", pt: "Meu\ncaçula" },
      bear: { en: "This one\nslept in", pt: "Esse demorou\npra acordar" },
      mouse: { en: "Small,\nbut mine", pt: "Pequeno,\nmas é meu" },
      dog: { en: "I can’t leave\nthis one", pt: "Esse eu\nnão largo" },
      owl: { en: "This one keeps\nme up", pt: "Esse me tira\no sono" },
      rooster: {
        en: "This one gets\nme out of bed",
        pt: "Esse me tira\nda cama",
      },
      rabbit: { en: "Did this one\nin a rush", pt: "Fiz esse\nna correria" },
      turtle: { en: "Slow,\nbut getting there", pt: "Devagar,\nmas vai" },
      bee: { en: "This one\nkeeps me busy", pt: "Esse\ndá trabalho" },
    },
    // {line} is what the card says: "Gone for 3 months. Came back like nothing happened."
    post: {
      en: "My {repo} is {pet}. {line} What animals are yours?",
      pt: "Meu {repo} é {pet}. {line} E os seus projetos, que bicho são?",
    },
  },
  pet: {
    text: {
      owl: {
        en: "{share} of my public commits came after midnight.",
        pt: "{share} dos meus commits públicos saíram depois da meia-noite.",
      },
      rooster: {
        en: "{share} of my public commits came between 5 and 9 in the morning.",
        pt: "{share} dos meus commits públicos saíram entre 5 e 9 da manhã.",
      },
      dog: {
        en: "I picked one and stayed: {share} of my commits went to {repo}.",
        pt: "Escolhi um e não larguei: {share} dos meus commits foram pro {repo}.",
      },
      octopus: {
        en: "One arm on every project. None got more than {share} of my commits.",
        pt: "Um braço em cada projeto. Nenhum passou de {share} dos meus commits.",
      },
      bee: {
        en: "I showed up to work on {seen} of {of} days.",
        pt: "Bati ponto em {seen} dos {of} dias.",
      },
      rabbit: {
        en: "I move in leaps: half of my year fit in {seen} days.",
        pt: "Vou de salto em salto: metade do meu ano coube em {seen} dias.",
      },
      cat: {
        en: "I only show up when I feel like it: {seen} of {of} days.",
        pt: "Só apareço quando quero: {seen} dos {of} dias.",
      },
      turtle: {
        en: "Slow and steady: I was there in {seen} of {of} months.",
        pt: "Devagar e sempre: eu tava lá em {seen} dos {of} meses.",
      },
    },
    title: { en: "I’m {pet}", pt: "Eu sou {pet}" },
    post: {
      en: "On GitHub in 2026 I was {pet}. {why} Which animal are you?",
      pt: "No GitHub, em 2026, eu fui {pet}. {why} E tu, que bicho é?",
    },
  },
  card: {
    title: { en: "My 2026", pt: "Meu 2026" },
    post: {
      en: "My 2026 on GitHub: {total} contributions, and it turns out I’m {pet}. Show me yours:",
      pt: "Meu 2026 no GitHub: {total} contribuições, e descobri que eu sou {pet}. Me mostra o seu:",
    },
    postOne: {
      en: "My 2026 on GitHub: {total} contribution, and it turns out I’m {pet}. Show me yours:",
      pt: "Meu 2026 no GitHub: {total} contribuição, e descobri que eu sou {pet}. Me mostra o seu:",
    },
  },
  film: {
    // under the handle, for whoever scrolls past it: they know the person
    opening: {
      title: { en: "Look what\nI got up to", pt: "Olha o que\neu aprontei" },
    },
  },
  // the last screen: the whole year in one go
  year: {
    button: { en: "Share my year", pt: "Compartilhar meu ano" },
    making: { en: "Making your video", pt: "Fazendo seu vídeo" },
    // "do I have to wait here?": no
    meanwhile: {
      en: "Making your video. Look through the pictures while you wait.",
      pt: "Fazendo seu vídeo. Pode ir olhando as imagens enquanto isso.",
    },
    ready: { en: "Your video is ready", pt: "Seu vídeo tá pronto" },
    // "where did the video go?": it failed, and what they have is still there
    lost: {
      en: "The video didn't make it on this device, but all the pictures are here.",
      pt: "O vídeo não saiu nesse aparelho, mas as imagens tão todas aqui.",
    },
    // what is in front of them goes out, or all of it
    share: {
      video: { en: "Share the video", pt: "Mandar o vídeo" },
      picture: { en: "Share this one", pt: "Mandar essa" },
      all: { en: "Share them all", pt: "Mandar todas" },
      some: { en: "Share {count} at once", pt: "Mandar {count} juntas" },
      done: { en: "Shared", pt: "Foi" },
    },
    save: {
      video: { en: "Save the video", pt: "Salvar o vídeo" },
      picture: { en: "Save this one", pt: "Salvar essa" },
      all: { en: "Save them all", pt: "Salvar todas" },
      // the pictures and the video
      whole: { en: "Save it all", pt: "Salvar tudo" },
      done: { en: "Saved", pt: "Salvou" },
    },
    // goes back to the screen in front and runs it
    replay: { en: "Replay", pt: "Rever" },
    gallery: { en: "The pictures of your year", pt: "As imagens do seu ano" },
    film: { en: "The video of your year", pt: "O vídeo do seu ano" },
    before: { en: "Previous", pt: "Anterior" },
    after: { en: "Next", pt: "Próxima" },
    // "and where can I post it?"
    fits: {
      en: "The video works on Stories, Reels, TikTok, Status, X and LinkedIn.",
      pt: "O vídeo serve pra Stories, Reels, TikTok, Status, X e LinkedIn.",
    },
    play: { en: "Play the video", pt: "Dar play no vídeo" },
    pause: { en: "Pause the video", pt: "Pausar o vídeo" },
  },
  // what the pictures are made of, the way somebody would order a print
  finish: {
    name: { en: "Finish", pt: "Acabamento" },
    matte: { en: "Matte", pt: "Fosco" },
    foil: { en: "Holo", pt: "Holo" },
    chrome: { en: "Chrome", pt: "Cromado" },
    gold: { en: "Gold", pt: "Dourado" },
  },
  link: {
    title: {
      en: "@{handle}’s 2026 on GitHub",
      pt: "O 2026 de @{handle} no GitHub",
    },
    description: {
      en: "The whole year in little squares, one per day. Press play, then do yours.",
      pt: "O ano inteiro em quadradinhos, um por dia. Dá o play e depois faz o seu.",
    },
    contributions: {
      en: "contributions on GitHub in 2026",
      pt: "contribuições no GitHub em 2026",
    },
    contribution: {
      en: "contribution on GitHub in 2026",
      pt: "contribuição no GitHub em 2026",
    },
    quiet: { en: "one little square per day", pt: "um quadradinho por dia" },
    dare: { en: "What’s yours?", pt: "E o seu?" },
    yours: {
      en: "Type your GitHub handle, see your year",
      pt: "Digita seu @ do GitHub e vê seu ano",
    },
  },
  button: { en: "Share", pt: "Compartilhar" },
  panel: {
    name: { en: "Share this picture", pt: "Compartilhar essa imagem" },
    picture: { en: "The picture: {title}", pt: "A imagem: {title}" },
    // "is it broken?": it is coming
    making: { en: "Making the picture…", pt: "Montando a imagem…" },
    close: { en: "Close", pt: "Fechar" },
    // on a phone, to its own sheet
    share: { en: "Share image", pt: "Compartilhar imagem" },
    shared: { en: "Shared", pt: "Foi" },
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
      pt: "O LinkedIn só aceita o link, então seu texto já tá copiado. É só colar no post.",
    },
    phone: {
      en: "Want it in your Stories? Point your phone’s camera here and post from there.",
      pt: "Quer nos Stories? Aponta a câmera do celular pra cá e posta de lá.",
    },
    failed: {
      en: "Your browser didn’t let me copy. Save the image: your link is on it.",
      pt: "Seu navegador não deixou copiar. Salva a imagem: seu link tá nela.",
    },
  },
};
