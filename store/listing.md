# Microsoft Store listing

Store ID: `9N9980J3KSJK` · web: https://apps.microsoft.com/detail/9N9980J3KSJK · deep link:
`ms-windows-store://pdp/?productid=9N9980J3KSJK` (both work only once the app is live).

Texts for the Nexy Store submission in Partner Center (app: **Nexy - Media Literacy**), kept here so
each new submission reuses them instead of rewriting from scratch. Paste each block into the field
of the same name under **Store listings** for the matching language.

Before pasting, check that the facts still hold for the version being submitted:

- The built-in sample posts ship as content packs (`resources/packs/`, one per language): since
  0.0.11, `en-core` (50 posts) and `pt-PT-core` (37 posts). The main language's pack is always
  added; the wizard offers the others, with English ticked by default, so a Portuguese install
  gets both and an English one only `en-core`. The descriptions say "around fifty posts" (one
  language's pack): update that and the last paragraph of both descriptions if the packs change a lot.
- AI-generated content can be English or Portuguese, but the language is not always the interface
  language: new bot posts and rewritten student posts use the interface language at creation time;
  bot comments and replies use the language stored on the post; campaign (PsyOp) posts follow the
  language the objective and target are typed in.
- Teachers can delete posts (with their comments), single comments (since 0.0.10) and bot accounts.
- OpenAI prices change, so the descriptions quote only a rough upper bound: under one cent
  (US$0.01 / 0,01 €) per new post. Re-check it if Nexy switches models or image quality. As of
  2026-12, a bot post costs about US$0.007: one low-quality 1024×1024 image (~US$0.006) plus
  under US$0.001 of text.

Partner Center limits: description up to 10,000 characters, up to 20 product features of 200
characters each, up to 7 search terms.

---

## English (en-us)

### Short description

A made-up social network for teaching media literacy. Students explore AI-generated posts, try to
spot fake news and bots, and see how disinformation campaigns work.

### Description

```text
Nexy is a free, open-source social network simulator for teaching media literacy and AI disinformation in the classroom.

It looks and feels like a real social network, but everything in it is invented: dozens of fictional accounts, around fifty posts and hundreds of comments, pictures included. Most accounts are bots and most content is AI-generated. Some stories are true, some are fake, and it's up to your students to tell which.

Explore with your class:
• How hard it is to tell bots from people, and real news from made-up stories
• How bots pile onto a post to agree, disagree or provoke (rage bait)
• How a machine can quietly change a person's text or photo
• How disinformation campaigns (white, grey and black propaganda) are built and spread

READY TO USE, NO SIGN-UP
A complete demo world comes built in. There's no account to create, and everything can be explored straight away. Without an OpenAI key, Nexy makes no internet connections at all and everything stays on your computer.

CREATE NEW CONTENT LIVE (OPTIONAL)
With your own OpenAI API key (a paid, pay-as-you-go service from OpenAI), Nexy can generate new posts, comments, images and disinformation campaigns during the lesson, in English or Portuguese. At current OpenAI prices, a new post typically costs less than US$0.01 (one cent), so a whole lesson usually costs a few cents. Your key is stored only on your computer.

CLASSROOM MODE
Students can join from their own computers or phones on the same local network and share the same world. A teacher-only password keeps the admin screens away from students, and the teacher can delete any post, comment or bot account.

FREE AND OPEN SOURCE
Made by a volunteer and released under the MIT license. Guides, lesson ideas and a demo video: joao-carloto.github.io/Nexy · Source code: github.com/joao-carloto/nexy

The interface is available in English and Portuguese. The built-in demo world comes in English and in European Portuguese: choose which languages to add, and which ones students see, in the teacher settings.
```

### Product features

1. A complete fictional social network built in: bots, posts, comments and images, ready to explore
2. Activities on telling bots from people and real stories from fake ones
3. Simulates rage bait, manipulated posts and white, grey and black disinformation campaigns
4. Works fully offline with the built-in demo world, with no account or sign-up
5. Optional live AI content creation with your own OpenAI API key, in English or Portuguese
6. Classroom mode: students join from their own devices on the local network
7. Teacher-only password protects the admin screens
8. Free and open source (MIT license)

### Search terms

1. media literacy
2. disinformation
3. fake news
4. social network simulator
5. critical thinking
6. AI literacy
7. classroom

---

## Português (pt-pt)

### Descrição curta

Uma rede social fictícia para ensinar literacia mediática. Os alunos exploram publicações geradas
por IA, tentam identificar notícias falsas e bots, e percebem como funcionam as campanhas de
desinformação.

### Descrição

```text
O Nexy é um simulador de rede social gratuito e de código aberto para ensinar literacia mediática e desinformação gerada por IA na sala de aula.

Tem o aspeto de uma rede social a sério, mas tudo nele é inventado: dezenas de contas fictícias, cerca de cinquenta publicações e centenas de comentários, com imagens. A maioria das contas são bots e a maioria do conteúdo é gerado por IA. Há histórias verdadeiras e histórias falsas, e cabe aos alunos descobrir quais são quais.

Explore com a sua turma:
• Como é difícil distinguir bots de pessoas, e notícias reais de histórias inventadas
• Como os bots se juntam numa publicação para concordar, discordar ou provocar (rage bait)
• Como uma máquina pode alterar discretamente o texto ou a fotografia de alguém
• Como se constroem e espalham campanhas de desinformação (propaganda branca, cinzenta e negra)

PRONTO A USAR, SEM REGISTO
Inclui um mundo de demonstração completo. Não é preciso criar conta, e pode explorar tudo de imediato. Sem chave da OpenAI, o Nexy não faz qualquer ligação à internet e tudo fica no seu computador.

CRIAR CONTEÚDO NOVO EM DIRETO (OPCIONAL)
Com a sua própria chave da API da OpenAI (um serviço pago, por utilização, da OpenAI), o Nexy gera novas publicações, comentários, imagens e campanhas de desinformação durante a aula, em português ou inglês. Aos preços atuais da OpenAI, cada publicação nova custa normalmente menos de 0,01 € (um cêntimo), por isso uma aula inteira custa poucos cêntimos. A chave fica guardada apenas no seu computador.

MODO SALA DE AULA
Os alunos podem entrar a partir dos seus computadores ou telemóveis, na mesma rede local, e partilhar o mesmo mundo. Uma palavra-passe exclusiva do professor protege os ecrãs de administração, e o professor pode apagar qualquer publicação, comentário ou conta de bot.

GRATUITO E DE CÓDIGO ABERTO
Feito por um voluntário e distribuído com a licença MIT. Guias, ideias de aulas e vídeo de demonstração: joao-carloto.github.io/Nexy/pt · Código-fonte: github.com/joao-carloto/nexy

A interface está disponível em português e inglês. O mundo de demonstração incluído existe em português europeu e em inglês: escolha que idiomas adicionar, e quais os alunos veem, nas definições do professor. Os conteúdos novos gerados por IA também podem ser criados em português.
```

### Funcionalidades do produto

1. Uma rede social fictícia completa: bots, publicações, comentários e imagens, pronta a explorar
2. Atividades para distinguir bots de pessoas e histórias verdadeiras de falsas
3. Simula rage bait, publicações manipuladas e campanhas de desinformação branca, cinzenta e negra
4. Funciona sem internet com o mundo de demonstração incluído, sem conta nem registo
5. Criação opcional de conteúdo por IA em direto, com a sua chave da OpenAI, em português ou inglês
6. Modo sala de aula: os alunos entram a partir dos seus dispositivos na rede local
7. Palavra-passe exclusiva do professor protege os ecrãs de administração
8. Gratuito e de código aberto (licença MIT)

### Termos de pesquisa

1. literacia mediática
2. desinformação
3. notícias falsas
4. fake news
5. pensamento crítico
6. rede social
7. sala de aula

---

## Submission fields (both languages)

### Privacy policy URL

https://github.com/joao-carloto/Nexy#privacy-policy

### Website

Under **Properties** (support info), not in the Store listings. It's the link the Store page shows
for the app. Set to the website in the listing-only submission after 0.0.9 (it was GitHub before):

https://joao-carloto.github.io/Nexy/

### Support contact info

Also under **Properties**. Keep GitHub, where people open issues:

https://github.com/joao-carloto/Nexy/issues

### What's new in this version

Per-language field under **Store listings** (up to 1,500 characters). Only shown for updates, so
leave it empty on a first submission. Newest version first; paste only the current one.

The text must cover everything since the last version **published in the Store**, not just since
the previous release: Store users never see versions that were skipped. Published so far: 0.0.5
(first submission, 2026-12-01), 0.0.7 and 0.0.8 (2026-12-08), 0.0.9 (2026-12-09), 0.0.10 (2026-12-16), 0.0.11 (2026-12-22). 0.0.6 was never submitted, so its
notes are merged into 0.0.7.

#### 0.0.11

English (en-us):

```text
- New sample posts in European Portuguese: 37 posts with comments and bot accounts, with an example of every kind of fake in the website's "Spot the fake" challenge.
- The sample posts now come as one pack per language. On first launch, choose which languages to add; later, add or remove each pack in Teacher > Settings > Sample content. Removing a pack never touches what your class created, and sample posts you delete stay deleted.
- New Teacher > Settings > Post languages: choose which languages students see posts in. Teacher > Manage Posts shows each post's language and can filter by it.
- Fixed: on first launch, Nexy could close if the welcome window was closed while the sample posts were still being set up.
- The welcome and Settings windows now show the Nexy icon.
```

Português (pt-pt):

```text
- Novas publicações de exemplo em português europeu: 37 publicações com comentários e contas de bots, com um exemplo de cada tipo de falsificação do desafio "Descobre o que é falso" do site.
- As publicações de exemplo vêm agora num pacote por idioma. No primeiro arranque, escolha que idiomas adicionar; mais tarde, adicione ou remova cada pacote em Professor > Definições > Conteúdo de exemplo. Remover um pacote nunca afeta o que a turma criou, e as publicações de exemplo que apagar não voltam a aparecer.
- Novo: Professor > Definições > Idiomas das publicações, para escolher em que idiomas os alunos veem publicações. Professor > Gerir Posts mostra o idioma de cada publicação e permite filtrar por idioma.
- Corrigido: no primeiro arranque, o Nexy podia fechar se a janela de boas-vindas fosse fechada enquanto as publicações de exemplo ainda estavam a ser preparadas.
- As janelas de boas-vindas e de Definições mostram agora o ícone do Nexy.
```

#### 0.0.10

English (en-us):

```text
- Security fix for classroom mode: a student post could carry hidden code that ran on the teacher's and other students' screens. Please update.
- Teachers can now delete a single comment without deleting the whole post: log in as the teacher, open the post and use the Delete button next to the comment.
- In Teacher > Manage Posts, clicking a picture opens the post, so you can read it before deleting it.
- New Help > About Nexy shows which version of Nexy you have.
- Fixed: a photo uploaded with a student post was kept on the computer when the post could not be created.
- Easier to read: dates, buttons, @mentions and the login hint are darker, to meet accessibility contrast guidelines.
- More of the interface is translated into Portuguese, including the post dates, the comments heading and the post management buttons.
```

Português (pt-pt):

```text
- Correção de segurança no modo sala de aula: uma publicação de aluno podia levar código escondido que corria nos ecrãs do professor e dos outros alunos. Recomenda-se a atualização.
- O professor pode agora apagar um único comentário sem apagar a publicação inteira: entre como professor, abra a publicação e use o botão Apagar junto ao comentário.
- Em Professor > Gerir Posts, clicar numa imagem abre a publicação, para a poder ler antes de a apagar.
- Novo: Ajuda > Sobre o Nexy mostra a versão do Nexy que tem instalada.
- Corrigido: a fotografia enviada com uma publicação de aluno ficava guardada no computador quando a publicação não podia ser criada.
- Mais fácil de ler: datas, botões, @menções e a dica de início de sessão estão mais escuros, de acordo com as recomendações de contraste para acessibilidade.
- Mais partes da interface traduzidas para português, incluindo as datas das publicações, o título dos comentários e os botões de gestão de publicações.
```

#### 0.0.9

English (en-us):

```text
- The welcome wizard and the Settings window now have an EN | PT language switch, and Settings is fully translated into Portuguese.
- The language you choose in the wizard becomes Nexy's language, and Nexy now remembers the language you pick between launches.
- Fixed: new posts could be written in English while Nexy was shown in Portuguese.
- Fixed: the language menu could show EN on a page in Portuguese.
- Help > How to Use Nexy now opens the new Nexy website, with step-by-step guides, lesson ideas and a printable "spot the fake" challenge. The in-app help was updated and links to it too.
```

Português (pt-pt):

```text
- O assistente de boas-vindas e a janela de Definições têm agora um botão de idioma EN | PT, e as Definições estão totalmente traduzidas para português.
- A língua escolhida no assistente passa a ser a língua do Nexy, e o Nexy lembra-se agora da língua escolhida entre utilizações.
- Corrigido: as publicações novas podiam ser escritas em inglês com o Nexy em português.
- Corrigido: o menu de idioma podia mostrar EN numa página em português.
- Ajuda > Como usar o Nexy abre agora o novo site do Nexy, com guias passo a passo, ideias de aulas e um desafio "detetar o falso" para imprimir. A ajuda dentro da aplicação foi atualizada e também tem o link.
```

#### 0.0.8

English (en-us):

```text
- Classroom mode now works without any firewall setup. Nexy adds the Windows Firewall permission it needs when it's installed or updated, so students on the same network can connect straight away, and the permission is removed if Nexy is uninstalled.
```

Português (pt-pt):

```text
- O modo sala de aula passa a funcionar sem configurar a firewall. O Nexy adiciona a permissão de que precisa na Firewall do Windows ao ser instalado ou atualizado, para que os alunos na mesma rede se liguem de imediato, e essa permissão é removida se o Nexy for desinstalado.
```

#### 0.0.7

English (en-us):

```text
- A refreshed demo world: outdated and repetitive posts were replaced with new ones that show common manipulation techniques, including an old photo passed off as breaking news, a fake school announcement, a giveaway scam, hidden advertising, a misleading statistic, clickbait, engagement bait, an AI-generated image, a fake fact-check, and rumours about exams and video games, plus a few ordinary, true posts.
- Every post and comment in the demo world now comes from a bot with a profile and picture.
- The new demo world is used on new installations. Existing installations keep their current posts, so nothing your class created is lost.
- Fixed an error message ("SQLITE_BUSY: database is locked") that could appear the first time Nexy was opened after installing.
- Clearer guidance when no OpenAI API key is set: pages that create posts, comments, campaigns or bots now explain that a key is needed and where to add it (Teacher > Settings), with a button that opens the settings directly. Students are told to ask their teacher.
```

Português (pt-pt):

```text
- Um mundo de demonstração renovado: publicações desatualizadas e repetidas foram substituídas por novas, que mostram técnicas de manipulação comuns, incluindo uma fotografia antiga apresentada como notícia de última hora, um falso comunicado de uma escola, um sorteio fraudulento, publicidade encoberta, uma estatística enganadora, clickbait, iscos de interação, uma imagem gerada por IA, uma falsa verificação de factos e boatos sobre exames e videojogos, além de algumas publicações banais e verdadeiras.
- Todas as publicações e comentários do mundo de demonstração vêm agora de um bot com perfil e fotografia.
- O novo mundo de demonstração é usado em novas instalações. As instalações existentes mantêm as publicações atuais, por isso nada do que a turma criou se perde.
- Corrigida uma mensagem de erro ("SQLITE_BUSY: database is locked") que podia aparecer na primeira vez que o Nexy era aberto depois de instalado.
- Indicações mais claras quando não há uma chave da API da OpenAI: as páginas que criam posts, comentários, campanhas ou bots explicam agora que é precisa uma chave e onde a adicionar (Professor > Definições), com um botão que abre as definições diretamente. Os alunos são aconselhados a pedir ao professor.
```

#### 0.0.6 (never submitted; included in 0.0.7 above)

English (en-us):

```text
- Fixed an error message ("SQLITE_BUSY: database is locked") that could appear the first time Nexy was opened after installing.
- Clearer guidance when no OpenAI API key is set: pages that create posts, comments, campaigns or bots now explain that a key is needed and where to add it (Teacher > Settings), with a button that opens the settings directly. Students are told to ask their teacher.
```

Português (pt-pt):

```text
- Corrigida uma mensagem de erro ("SQLITE_BUSY: database is locked") que podia aparecer na primeira vez que o Nexy era aberto depois de instalado.
- Indicações mais claras quando não há uma chave da API da OpenAI: as páginas que criam posts, comentários, campanhas ou bots explicam agora que é precisa uma chave e onde a adicionar (Professor > Definições), com um botão que abre as definições diretamente. Os alunos são aconselhados a pedir ao professor.
```

### Publishing hold

Submission options → **Don't publish this submission until I select Publish now**, so the app only
goes live once the GitHub release and the README Store link are ready too. Since 0.0.7 the GitHub
release carries no installer, only the release notes and the Store link.

### Restricted capability justification (`runFullTrust`)

The field takes at most 500 characters (this text is 491).

```text
Electron desktop app packaged as MSIX; runFullTrust is needed to run it as a regular desktop app. It serves its UI from a local web server on 127.0.0.1 (reachable on the local network only if the teacher enables classroom mode). It writes only to its own per-user data folder and reads other files only when the user picks an image to upload. No services, drivers or startup tasks. Its only system change is a manifest-declared inbound firewall rule for classroom mode, removed on uninstall.
```

### Notes for certification

Paste on the **Additional Testing Information** page (linked from Submission options), not on
Submission options itself.

```text
Nexy is an educational tool for teaching media literacy. It deliberately SIMULATES a social network full of bots, fake news and disinformation campaigns, so teachers can show students how online manipulation works. All accounts, posts and images are fictional.

How to test without any setup:
- On first launch, a short wizard asks about AI setup: choose to skip it. Nexy then opens a complete built-in demo world (fictional accounts, posts, comments and images) that can be fully explored with no account and no internet connection.
- The admin screens (Manage Posts, Manage Bots) are protected by a teacher password that the wizard generates and shows on screen.

AI features: creating new posts, comments, images and campaigns needs the teacher's own OpenAI API key, entered in Teacher > Settings. Without a key these buttons explain that a key is required; nothing else is affected. When a key is set, requests go only to OpenAI's API; Nexy has no servers of its own and collects no data.

Safeguards for AI-generated content: content is generated through OpenAI's models, which apply OpenAI's own content moderation. The teacher can delete any generated post (with its comments) or bot account from the admin screens. Generated images carry machine-readable AI-provenance metadata.

Classroom mode (optional, off by default) lets students on the same local network open Nexy in a browser. For this, the package declares an inbound TCP firewall rule for Nexy.exe (windows.firewallRules), so teachers don't have to configure Windows Firewall by hand. The rule is tied to the program rather than a port because Nexy's local server uses a random free port on each start. While classroom mode is off the server only listens on 127.0.0.1, so the rule allows no outside connections.
```
