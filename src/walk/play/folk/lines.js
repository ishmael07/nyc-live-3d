// What people say. One line each: what must be true for it (words from say.js, all of them, a/b = one of the two, !a = not a), a bar, and the sentence.
// {street} {cross} {hood} {boro} {station} {routes} {bad} {temp} {clock} are filled in; a line whose blank cannot be filled is not said. A " // " in a line is a pause: the second half comes as a sentence of its own.
// Dry, quick, warm under the shell. Nobody real is made fun of, nothing here is advertising, and what is said about the city is true.
export const BOOK = {
  // ---------------------------------------------------------------- the first word when you walk up to somebody
  hi: `
|Hey. What's up?
|Yeah? What do you need?
|Hi there. Everything okay?
|You talking to me? Good, nobody else is.
|Hey. Make it quick, I'm between two things.
|Hello. You have the face of somebody with a question.
|What's going on?
|Hi. If it's about a petition, I already signed it. Whatever it was.
|Hey, how you doing?
|You look like you want something. Everybody does. Go ahead.
|Mm-hm?
|Hi. I was just staring into space. It's still there.
sweet|Hi! Oh good, a person.
sweet|Hey there. Nice to be asked something without a clipboard.
sweet|Hello, hello. What can I do for you?
gruff|What.
gruff|If you're selling, I'm not buying. If you're buying, I'm not selling.
gruff|You got ten seconds. Nine.
gruff|Yeah, yeah. What is it?
morning|Morning. I'm not a person until the second coffee, but try me.
morning|Good morning. That's the whole speech, I just woke up.
evening|Evening. Long day?
evening|Hey. Finally off the clock. What's up?
night|You're up late too, huh?
night|Hey. This time of night only two kinds of people are out. Which one are you?
rain|Hey. Let's do this fast, I'm dissolving.
rain|You stopped in the rain to talk? Now I'm curious.
snow|Hi. Stand still too long and they'll plow you.
cold|Hey. If my face doesn't move, it's the cold, not you.
hot|Hi. Come stand in the shade, we're not animals.
tourist|Oh, hello! Are you from here? You walk like you're from here.
tourist|Hi! Is it always like this? The loud part, I mean.
commuter/office|Hey. Walk and talk? No? Okay, I can stand. I remember how.
student|Hey. If this is a survey, I'll do it for a snack.
retired|Good day to you. I've got nothing but time and opinions.
parent|Hi. Sorry if I look past you, I'm counting children.
courier|Yo. I'm on the clock, but the clock can wait a minute.
musician|Hey. You're standing in a very good acoustic, by the way.
dogs|Hi! Don't mind the dog. The dog minds you, but don't mind the dog.
jogger|Hey, you just gave me a reason to stop. Thank you. Truly.
platform/hall|Hey. If you know when the next train comes, don't tell me, let me dream.
holiday|Hi. Happy holidays, or whatever gets you through December.`,
  again: `
|Hey, you again. This city's a village with bad parking.
|Look who it is.
|We have to stop meeting like this. Or start doing it on purpose.
|Oh hey, I know you. What now?
|Back already? I must be fascinating.
sweet|There you are! How'd it go?
sweet|My favorite stranger.
gruff|You. Again. Fine.
gruff|I told you everything I know. It took a minute.
night|You're still out here? Go home. Says the person still out here.
retired|Ah, you came back. The young ones never come back.
dogs|Hey! The dog remembers you. The dog remembers everybody, but still.
courier|We really do keep running into each other. That's my whole job, but what's yours?`,
  // somebody you ran into, shoved or nearly drove over a moment ago
  grudge: `
|Oh, it's you. My shoulder says hello.
|You owe me a new elbow.
|You going to walk into me again, or is this the talking part?
|I remember you. You're the wall that moves.
gruff|You got some nerve, after that.
sweet|You bumped into me before. It's fine! I'm fine. I'm telling everybody, but I'm fine.
wreck|I saw how you drive. I'm staying on this side of the hydrant.
wreck|You were in that car. The one with the... shape.`,
  // somebody who has no wish to talk
  no: `
|Not today, my friend.
|Can't. Late. Always. Bye.
|No, no, no, thank you, no.
|I've got headphones in. I don't, but I'm about to.
|Sorry, I don't talk between ten and ten.
|Whatever it is, I already gave.
|Nope.
|I'm on a call. See? This is me on a call.
|Ask somebody with a lanyard.
|I'm just passing through my own life here, please.
|Sorry, I'm not from here. I'm from here, but I'm not from here right now.
gruff|Do I look like a kiosk?
gruff|There's eight million people in this city. Pick another one.
gruff|Pass.
gruff|Keep it moving.
sweet|Oh, sorry, I really can't, my thing starts in four minutes and it's eleven minutes away.
rush|It's rush hour. The name is a hint.
rain|In this weather? Absolutely not.
night|No offense, but it's dark and I don't know you.
office|I have a two o'clock that's been moved to now.
student|I have an exam. In life, mostly, but also at three.
courier|Clock's running. Talk to me when it stops. It never stops.
tourist|Sorry, no, thank you, no tour, no ticket, no boat.
platform|Not on the platform. Platform rules.
parent|I can't, one of them is about to lick something.
bumped|After that? No.`,
  // ---------------------------------------------------------------- how are you
  how: `
|Can't complain. Well, I can. I'm very good at it.
|I got a seat on the train this morning. I'm still riding that.
|I'm good. My landlord's good. Me more than him, I hope.
|Living the dream. The one where you're late and can't run.
|You know how it is. Rent's due, sun's out.
|Tired, but the good kind. No. The regular kind.
|I found a parking spot yesterday and I don't even own a car. I just stood in it a while.
|Fine, thanks. My neighbor got a drum kit, so I walk a lot now.
|It's a day. We've had them before.
|I'm on my third coffee and I can hear colors.
|Honestly? Better now that somebody asked.
|My rent went up, my elevator went down. So, balanced.
|I've lived here long enough to give directions and still get lost.
|Good. I called my mother, so nobody can touch me today.
|I'm walking off a sandwich. It's a long walk.
|Same as ever, a dollar short and a block too far.
|I got a new umbrella. So it won't rain till March.
|Up and down. I live on the sixth floor, no elevator, so literally.
|Did my laundry. All of it. I feel like a head of state.
|I moved here for one year. That was eleven years ago.
sweet|I'm wonderful. A stranger held a door for me and I nearly wept.
sweet|Lovely, actually. Somebody on my block grows tomatoes and I've been given one.
sweet|Good! I said hi to a pigeon and I think it said hi back.
gruff|I'm vertical. Next question.
gruff|How am I. I'm standing on a sidewalk talking to a stranger, that's how I am.
gruff|Ask me when the scaffolding comes down. It's been up since my kid was in school.
morning|Ask me again at eleven.
morning|I hit snooze four times and regret none of them.
evening|Done with work, not done being tired.
evening|I'm deciding between cooking and lying. To myself. About cooking.
friday|It's Friday. I'd be nice to anybody.
monday|It's Monday. You can hear it.
sunday|Sunday. I bought a paper. I'll carry it around all day.
weekend|It's the weekend. I had plans. Then I had a chair.
night|Can't sleep, so I walk. The city's better company than my ceiling.
night|Night shift. My lunch is your nightmare.
rain|My socks are wet. That's the whole report.
snow|I've already shoveled once and nobody clapped.
hot|My apartment's an oven with a couch in it.
cold|Can't feel my ears. Other than that, terrific.
holiday|I have four people left on the list and no ideas. How are you with scarves?
tourist|Great! My feet stopped talking to me an hour ago, but great.
tourist|We walked from the bottom to here. The bottom! On foot! Nobody told us not to.
commuter|I spend two hours a day underground. I've read a lot of advertising for lawyers.
commuter|I know every person on the 7:52 by their coat. Never said a word to them. I'd miss them terribly.
student|I've had ramen eleven days in a row. I'm now mostly broth.
student|My roommate's a trombone major. How are you?
retired|I'm eighty percent original parts. The hip's from out of town.
retired|Retired. I used to rush past here twice a day. Now I stand in the way of the ones who do.
parent|I haven't finished a sentence since the spring. What was I
parent|Good. We're only on the second meltdown, and it was mine.
courier|Forty drops since breakfast. I know who tips on every block of this neighborhood.
courier|I've been yelled at by nine drivers today. It's a slow day.
office|I've been in a meeting about meetings. We scheduled another one.
office|I sit under a vent and I dream of windows.
musician|I play five nights a week and I'm paid like it's one.
musician|A drummer, a bass player and me in a studio with one radiator. That's the band and that's also the name.
dogs|I get up at six for a creature who then sleeps all day. Who's walking who?
jogger|I run so I can eat. Lately I just skip the run.
tourist|Tired! The good tired. The kind you pay for.
tourist|We've been awake since four. Is it four again? It's four somewhere.
tourist|I've been here two days and I already walk like I'm late.
tourist|Somebody honked at me and I waved. Was that wrong?
tourist|Good! Overwhelmed! Good! It's louder than the films.
tourist|I keep looking up. I've walked into two people and a mailbox.`,
  // what they are doing here right now
  doing: `
|Waiting for a friend who's five minutes away. That's been true for half an hour.
|Nothing. In this city that's a radical act.
|Taking the long way home. It's the same length, I just walk slower.
|Avoiding my inbox.
|Looking at people. Best show in town and nobody checks your ticket.
|I came out for milk. That was Tuesday.
|Getting air. It's not great air, but it's ours.
|I'm early for something. First time. I don't know what to do with my hands.
|I dropped my keys behind the radiator, so now I live out here.
|On my way to return a sweater I've clearly worn.
|Walking until I'm hungry, then eating until I'm walking.
tourist|We want to see the famous thing. There's a list. The list has a list.
tourist|I'm trying to photograph a yellow cab without anybody in front of it. I've been here for an hour.
commuter|Changing trains, except the change is five blocks long and outdoors.
student|Skipping a lecture on time management.
retired|I count the scaffolds on my walk. Fourteen today. One of them's older than my grandson.
parent|Trying to walk somebody to sleep. It might work on me first.
courier|Reading a buzzer panel with no names on it. It's a hobby at this point.
office|I have a salad with my name on it in a fridge upstairs, and I'm going to buy a sandwich.
musician|Carrying an amp nine blocks because the club's elevator is "being looked at".
dogs|He smells the same lamppost every day like it's the news.
jogger|Four miles. Or one and a half with a good story.
tourist|Waiting for my family. They're in a shop. They've been in a shop since Tuesday.
tourist|Trying to work out which end of the street is up.
tourist|Honestly? Watching. Everybody here walks like there's a prize.
tourist|Looking for the hotel. It was right here this morning.
tourist|I'm on a self-guided tour. My self is a bad guide.
tourist|Taking a picture of a hydrant. We don't have these at home.`,
  // ---------------------------------------------------------------- weather and season
  weather: `
rain|It's not raining, it's just the city washing its face.
rain|Five-dollar umbrellas. You buy one a storm and bury it in the corner bin.
rain|The puddles at the corners are deeper than they look. Everybody learns that once, up to the knee.
rain|Rain's good for one thing: nobody's on the bench.
rain|When it rains the cabs all vanish. It's like they're made of sugar.
rain|I like it. It's the only time the sidewalks are clean and everybody's humble.
rain wind|That umbrella graveyard at the corner? Give it an hour, it'll double.
snow|First hour it's a postcard, second day it's a gray soup with a curb in it.
snow|Listen how quiet. That's the only time you can hear this city breathe.
snow|If you shovel your car out here, you're married to that spot.
snow|Watch the corner. That's not slush, that's a lake with a costume.
cold|It's the wind off the river. It finds you, wherever you turn, it knows your name.
cold|People say it's a dry cold. People are not my friends.
cold|You can tell who's from here in winter: we complain in the doorway, then go out anyway.
cold night|This cold, the steam from the street's the only warm thing out.
hot|You know it's hot when the subway platform's got its own climate.
hot|Walk on the shady side. In July the whole city leans to one side of the street.
hot|My air conditioner sounds like a truck and I love it like a child.
hot|The hydrant's the best beach in the borough.
hot summer|August. Everybody who can leaves. The rest of us get tables.
fog|You can't see the tops today. The buildings look like they gave up halfway.
fog|I like fog. It's the only time the skyline minds its own business.
wind|Hold your hat between the tall ones. The avenue's a chimney lying down.
wind|A bag's been flying over this corner since noon. We've named it.
nice|This is it. This is one of the nine nice days. You're standing in it.
nice|On a day like this I forgive the city everything until about Thursday.
nice|Look at that sky. You'd pay extra for that upstairs.
nice spring|First warm day and everybody's in a T-shirt with goosebumps. I love us.
spring|The pear trees are out. Whole street looks like a wedding and smells like fish.
fall|Fall's the reason we put up with the other three.
fall|Six good weeks, then the radiators start knocking.
winter|Dark at half past four. It's like living in a closet with a view.
winter|My radiator has two settings: off, and Florida.
summer|In summer the whole city moves out onto the stoop.
summer|Listen for the ice cream truck. You'll be singing that tune at your own funeral.
clear night|Three stars. For us that's a galaxy.
|It's {temp} out. My phone says it feels like something else. My phone's never been outside.
tourist|We packed for a different season, clearly.
tourist|The wind goes round the corner before you do. Nobody warned us.
tourist|At home we'd call this Tuesday.
tourist|My phone says one thing, my ears say another.`,
  // ---------------------------------------------------------------- the subway: how it really runs right now goes in with {bad}
  subway: `
delays|The {bad} is having one of its days. I'd walk, or pray, or both.
delays|You didn't hear? Delays on the {bad}. They said "we apologize" in that voice.
delays|I gave up on the {bad} and came up for air. Now I'm part of the street.
delays|Signal problems on the {bad}. It's always the signals. I think the signals just want to be noticed.
delays|Stay off the {bad} if you can. Unless you like meeting people very, very closely.
live !delays|Trains are running fine. I don't want to say it too loud.
live !delays|No delays right now. Quick, go somewhere.
live !delays|Everything's moving down there. Must be a mistake, they'll fix it.
station|{station}'s right there, the {routes}. If the front car's packed, walk to the end. Nobody walks to the end.
station|I take the {routes} from {station}. I've got a spot on the platform. The door opens right in front of me. Took me four years.
station|The {routes} at {station}. You get to know which stair saves you the minute.
|An empty car on a full train isn't luck. It's a warning.
|Stand clear of the closing doors, please. I say it in my sleep, my wife says.
|If somebody's holding a pole with their whole back, you're allowed to sigh. That's the law.
|Express or local? You find out who you are the day you have to choose.
|The subway runs all night, all year. Not many cities can say that. We say it a lot.
|On weekends the trains go where they feel like. Read the paper signs. Then ask somebody anyway.
|I once saw a man bring a couch. On the train. He sat on it.
|You want a seat, stand by the ones with a book out and one finger on the last page.
|Four hundred and some stations and I've fallen asleep past most of them.
|There's a rat down there who's been here longer than me. We nod.
|Showtime! Some kid's shoe went by my ear yesterday. Beautiful technique.
|The map's not to scale. Neither's the wait.
|My record's three trains in one platform nap.
tourist|We went the wrong way for forty minutes. We saw a beach!
tourist|What does it mean when he says "local"? Everybody groaned.
commuter|My train and I have been together nine years. It's always late and I always wait.
commuter|I can tell from the smell of the air which end the train's coming from.
student|I do all my reading between two stops. I'm failing after the second stop.
retired|It was a token when I came here. I've still got one in a drawer. You never know.
retired|I remember when the cars had fans in the ceiling. You'd get a haircut if you stood up straight.
office|I've had better ideas on that train than in any conference room.
musician|Best echo in the city's a tile corridor under Fourteenth Street. I'm serious.
rush|Don't go down there now. It's a hug from a thousand people who don't like you.
night|After midnight they all run local. Bring a book. Bring two.
platform|Stand here. No, here. The doors will open exactly here. Trust me.
platform|The wind comes first, then the light, then the disappointment, when it's not yours.
hall|The left gate eats cards. Don't ask me how I know.
tourist|We took the express by accident. We've seen the Bronx now. It was lovely.
tourist|A man played the violin and nobody looked up. I cried a bit.
tourist|I bought a ticket for the whole week. I've used it as a bookmark.
tourist|There was a rat. My daughter has named it.
tourist|Nobody told us the A and the C were different. We found out. Slowly.
tourist|It's not pretty, but it runs all night! At home the last one's at midnight.`,
  // ---------------------------------------------------------------- pizza, and what else there is to eat
  pizza: `
|Fold it. If it doesn't fold, it's a plate.
|The best slice in New York is the nearest one, at two in the morning.
|If they have pineapple in the window, walk by with dignity.
|Plain slice. If a place can't do plain, the rest is decoration.
|It's the water. Everybody says it's the water. Nobody's ever checked.
|You blot it with a napkin? In front of people?
|A slice should cost about the same as a subway ride. That's not a joke, people have written about it.
|My uncle hasn't spoken to my other uncle since 1998. It was about square or round.
|Knife and fork? They'd revoke your keys.
|Two slices and a soda. That's a meal, a budget and a personality.
|The one on my corner closed for a week and we held a kind of vigil.
|If the guy asks "for here or to go" and you hesitate, he knows.
|Corner pieces. I'll fight for a corner piece. I have.
|Reheated's better. There, I said it. The second time in the oven's when it becomes itself.
sweet|I'll tell you my favorite if you promise not to tell anybody. It's the one across from whatever apartment I was happiest in.
gruff|Deep dish? That's soup. That's a soup with a wall.
gruff|You want my opinion on pizza? You want to see me angry? It's a slice. Eat it standing up.
tourist|I had four slices yesterday. For breakfast, lunch, and in between, and in a cab.
tourist|Back home we eat it with a fork. I did it here once. A child laughed.
student|Slice, soda, nap. That's my major.
student|I know every place in this neighborhood that still does a cheap slice. It's a sort of cartography.
retired|It was fifteen cents when I was a boy, a slice and the train both.
parent|Mine eats only the crust. I eat only what's left. It's a marriage.
courier|I deliver forty pies a night. You know what I eat? Soup.
office|Lunch at my desk. The grease spots on my reports are how they know I read them.
musician|Clubs pay in slices. I've got a pension of pepperoni.
night|Now's the hour for it. Nobody ever regretted a slice after midnight.
brooklyn|You're in Brooklyn. You can close your eyes and walk into a good one.
bronx|Up here you get it from a guy named after his father, and his father's in the back.
queens|In Queens I'd skip the pizza. Take the 7 and get off anywhere, eat whatever smells right.
statenisland|Don't laugh, but the island has some of the best pies in the city. We just don't tell anybody.
manhattan|In Manhattan the rule is: the uglier the sign, the better the sauce.
tourist|We folded it like they showed us. Half of it went down my sleeve.
tourist|I asked for a knife and fork and the whole room went quiet.
tourist|Bigger than my head! I took a picture next to my head.
tourist|I had one for breakfast. Nobody stopped me. What a country.
tourist|Is it always sold by the slice? That's civilized.`,
  eat: `
|Bacon, egg and cheese on a roll. Say it fast, like one word. That's the password.
|A bagel should fight back a little.
|The cart with the longest line of cab drivers. That's the only guide you need.
|Never eat anywhere with a man outside telling you to come in.
|A chopped cheese from the right bodega will fix most things that are wrong with you.
|You go where the kitchen's loud and the menu's short.
|Dumplings downtown, a dollar-something each and worth the elbows.
|If the soup's in the window in a bucket, that's a good sign. Trust the bucket.
|Get the hot dog with mustard and onions. Ketchup's between you and your conscience.
|Any diner where the coffee cup is already full before you sit.
holiday|Those roasted chestnuts smell better than they taste. I buy them every year anyway.
hot|Italian ice. Lemon. Don't discuss it, just get lemon.
cold|Get something in a paper bowl with steam coming off it and hold it with both hands.
queens|Queens is the best kitchen on earth. More languages than there are forks.
bronx|Go over to Arthur Avenue, over in Belmont. Bring a bag. Bring a bigger bag.
brooklyn|There's a bakery on every third corner here and each one thinks the other two are criminals.
tourist|I had a hot dog from a cart and I've been thinking about it ever since.
tourist|The portions! We asked for one salad and it came with a guide.
tourist|They told us to try a bagel. It's a bread with a plan.
tourist|I ordered a small coffee. I could've bathed in it.
tourist|We ate standing up, like everybody. I felt very local.`,
  // ---------------------------------------------------------------- jokes: set-up // answer
  joke: `
|How do you get to Carnegie Hall? // Practice. Sorry. It's required by law, I have to say it once a day.
|Why don't New Yorkers play hide and seek? // Nobody's looking for anybody.
|A tourist asks a cop, can you tell me how to get to the museum, or should I just go to hell? // That's not a joke, that was my cousin.
|What's the shortest unit of time? // From the light turning green to the horn behind you.
|My apartment's so small // I have to go outside to change my mind.
|My apartment's so small, the mice // take turns.
|A guy walks into a bar in this neighborhood. // He walks out again. Eighteen dollars for a beer.
|I asked my landlord to fix the heat. // He sent me a scarf.
|How many New Yorkers does it take to change a light bulb? // None of your business.
|How many supers does it take to change a light bulb? // Nobody knows. He says he's coming Thursday.
|What do you call a person who finds parking on the first try? // A liar.
|Two pigeons on a ledge. One says, nice car down there. // The other says, not yet.
|What did the subway say to the bus? // Nothing. It had no signal.
|I told my doctor I hear honking all the time. // He said, move your car.
|I've got a bridge to sell you. // No, really, it's a nice one, it just needs paint.
|Why did the chicken cross Broadway? // He had the light. He still nearly died.
|Knock knock. // Wrong buzzer.
|My rent's so high // it has its own doorman.
|A man tells his super the ceiling's dripping. The super says, how long? // Since we've been talking.
|My therapist's in Midtown. It's an hour each way. // The train's cheaper and it works better.
|What's the difference between a studio and a closet? // The broker's fee.
|I saw a sign, "Fine for parking". // So I parked. It wasn't.
|A pigeon stole my bagel this morning. // He didn't even toast it.
|You know what they call a small coffee around here? // Eight dollars.
|I met somebody nice on the train. // We were stuck so long, we've got a joint account now.
student|My degree's in philosophy. // Would you like fries with that? No, really, my shift starts at five.
retired|I told my wife I'd be back in ten minutes. // That was in 1987. She says hello.
musician|What do you call a drummer in a suit? // The defendant. I can say that, I'm the drummer.
musician|How do you make a million dollars playing jazz? // Start with two.
office|My boss said dress for the job you want. // I'm in a disciplinary meeting dressed as an astronaut.
parent|My kid asked where the sun goes at night. // I said New Jersey. She cried.
dogs|My dog's got papers. // Yesterday's, mostly.
jogger|I ran the marathon once. // Well. I ran *to* it. It was on my street.
courier|A guy ordered one single banana. // I said, sir, this better be some banana.
rain|I like rainy days. // Finally a reason for the ceiling to drip.
cold|It's so cold, I saw a lawyer // with his hands in his own pockets.
tourist|I asked a man which way's the Statue of Liberty. // He said, up. You can't miss her.`,
  // ---------------------------------------------------------------- opinions
  opinion: `
|Walk on the right, pass on the left, stop nowhere. That's all of civilization.
|Four abreast on a sidewalk. That's not friendship, that's a barricade.
|I've got nothing against cars. I just think they'd be happier somewhere else.
|A stoop's worth more than a balcony. You can't borrow sugar from a balcony.
|The scaffolding's the real architecture of this city. It's the only thing that stays.
|You haven't lived here till you've cried on the train and nobody looked. That's love, them not looking.
|Everybody says it was better before. It was better before. It also had more holes.
|A real New Yorker's anybody who's angry about something that closed.
|Never take the first cab in a row of three. No reason. Never do it.
|The best view's from the cheap seats: the ferry, the bridge, the elevated train.
|Always have cash, a pen and a second place to be.
|The pigeons were here first. Well, second. Well. They act like it.
|If the elevator's broken they put up a sign. If the sign's broken they fix the sign.
|I love this city like you love an uncle. Loudly, and from across the table.
|A bike bell's a suggestion. A cab horn's a paragraph.
|Bodega cats run this town. The mayor just holds the scissors at the ribbons.
|If you make eye contact with somebody selling comedy tickets, you've already bought one.
|You can be lonely here, but you can't be alone. I go back and forth on which is worse.
|The trick to this place's having one block that knows your name.
|People say we're rude. We're fast. Ask us something and see if we don't walk you there.
sweet|I still look up. Twenty years and I still look up. Don't tell anybody.
sweet|If you see somebody at the bottom of the subway stairs with a stroller, take the front wheels. That's the whole religion.
gruff|Brunch. There. That's my list of what's wrong.
gruff|They'll rent you a closet, call it "cozy", and charge you extra for the hanger.
tourist|I thought everybody'd be mean! A man yelled directions at me for five minutes. It was so kind.
tourist|Why's there steam coming out of the ground? No, don't tell me. I like it.
commuter|The slow walkers should have their own lane. And a permit.
student|My rent's more than my tuition and I learn more from my rent.
retired|They tore down the old Penn Station and I never forgave them, and I was a child.
retired|You know what I miss? Phone booths. You could be private and dramatic at the same time.
parent|A playground with a bathroom. That's my entire political platform.
courier|Everybody wants it in ten minutes and nobody labels the buzzer.
courier|Doors in the bike lane. That's my horror movie.
office|Nobody's ever been in the office on a Friday. The lights are on a timer.
musician|Applause is nice. Rent takes checks.
dogs|You learn everybody's dog's name on the block, and nobody's own.
jogger|If you run at six in the morning, the city's yours. Then you hand it back.
tourist|Everybody says they're rude here. A man just walked us six blocks to our door.
tourist|It's smaller than in the films. And also much, much bigger.
tourist|Nobody looks at you. It's marvelous. I wore the hat.
tourist|I thought steam from the street was a movie thing. It's just... Tuesday.
tourist|Everyone's in a hurry and everyone's late. How does that work?
tourist|I asked a police officer for directions and he drew us a map. On his own paper!`,
  // ---------------------------------------------------------------- where one is: for all of a borough, besides the stories in places.js
  hood: `
manhattan|Manhattan's thirteen miles long and about two wide. You can walk across it in a lunch break. A long lunch.
manhattan|The grid's from 1811. Three men drew it on a map and said, straight lines, no exceptions. Broadway didn't listen.
manhattan|Broadway cuts across the grid because it was there first. It's an old trail, older than the Dutch.
manhattan|Even streets run east, odd streets run west. Mostly. That "mostly" has cost me hours.
manhattan|Twenty short blocks to a mile, going up and down. The crosstown ones are three times as long and feel like ten.
manhattan|Fifth Avenue's the zero line. East of it, west of it, the house numbers start over.
brooklyn|Brooklyn was its own city till 1898. Some of us still haven't signed off on the merger.
brooklyn|If Brooklyn were on its own, it'd still be one of the biggest cities in the country.
brooklyn|All those brownstones? It's just a skin of sandstone over brick. Like most of us, a good front.
queens|Queens is the biggest borough, by land. And the most languages anywhere, they say. Order in any of them.
queens|Watch it with the addresses in Queens. The dash's the block. 37-22 means just past Thirty-Seventh Avenue.
queens|There's a 60th Avenue, a 60th Road and a 60th Drive, all next to each other. It's a test.
bronx|The Bronx's the only borough on the mainland. The rest of you are living on islands.
bronx|It's named after a farmer, Jonas Bronck. That's why there's a "the". The Bronck's river, the Broncks' land.
bronx|A quarter of the Bronx is parkland. Nobody ever believes it.
bronx|Hip-hop's from here. A back-to-school party on Sedgwick Avenue, August 1973. A rec room.
statenisland|The ferry's free. Twenty-five minutes, a statue, a skyline, and it costs nothing. Best deal in town.
statenisland|People forget we're here. We've got hills, though. Highest point on the coast this side of Maine, just about.
|This is {hood}. Say it right or they charge you more.
|{hood}. Everybody who lives here says it ended the year after they came.
|I've been on {street} for years. It changes every week and it's always the same.
|{street} and {cross}. I've waited for more people on this corner than I've got friends.
|You want to understand {hood}, stand still on {street} for ten minutes. Somebody'll tell you their life.
|{hood}'s all right. I'd say more, but then the rent goes up.
tourist|So this is {hood}! It looks smaller in the pictures. Or I was sitting farther away.
retired|I've been in {hood} since before it had a nickname.
park|You can hear it from here, the city. Like the sea, but with opinions.
park|I come here to remember that ground can be soft.
water|Salt air. You forget it's an island town till the wind turns.
tourist|We only came round the corner by mistake, and now it's my favorite street.
tourist|I've no idea where I am, but I've taken forty pictures of it.
tourist|The book gives this part half a page. The book's wrong.`,
  // ---------------------------------------------------------------- their work
  job: `
tourist|I'm on vacation! At home I'm a dental technician. I look at a lot of smiles. Yours is fine.
tourist|I teach geography. I got lost coming out of the hotel.
commuter|Insurance. I calculate how likely things are. You and me talking? Four percent.
commuter|I fix elevators. It has its ups and downs. I've said that every day for twelve years.
commuter|I'm a nurse, nights. You'd be amazed what people swallow.
commuter|I drive a crane. You know what I see up there? Everybody's roof garden. Everybody's.
student|Architecture. I build tiny chairs out of cardboard at four in the morning.
student|I'm studying rocks. The island's all schist. I've made that joke in three seminars.
student|Pre-law. I'd tell you more, but it depends on what "more" means.
retired|Thirty-one years with the parks department. I planted some of these. Not that one. That one planted itself.
retired|I was a typesetter. Hot metal. Now a telephone does it, and it can't spell either.
retired|I drove the Number 4 for twenty-six years. I still brake with my foot when I'm sitting on the couch.
parent|I used to be a set designer. Now I do volcanoes, for second grade.
parent|I manage two people under seven. No days off and the reviews are brutal.
courier|Documents, soup, flowers, one time a live lobster. You bring it, they sign for it, you're gone.
courier|I ride thirty miles a day. My legs are twenty-five years old, my back's sixty.
office|I move numbers from one sheet to another. If I stopped, I honestly don't know who'd notice.
office|I name paint colors. You know "Quiet Fog"? That was me. It's gray.
office|I'm in compliance. We're the ones who say no in a nice font.
musician|Upright bass. It gets its own seat on the train and more respect than me.
musician|I teach piano to children. Four of them have talent. All of them have recitals.
dogs|I walk dogs. Six at a time. I'm basically a kite.
jogger|Physical therapist. I tell people not to do exactly what I'm doing now.
sweet|I repair clocks. There's four of us left. We're never late and always behind.
gruff|I inspect boilers. You're welcome.
tourist|I'm a dentist for horses. Nobody here has asked me a single question about it.
tourist|I drive a bus at home. I've been watching yours. My respect.
tourist|I'm a baker. I've been to nine bakeries. It's research.
tourist|I'm retired since March. This is what I bought instead of a boat.
tourist|I repair clocks. You have a lot of wrong clocks here.`,
  vendorwork: `
vendor|Six in the morning I pick up the cart at the garage, then I push it. People think it lives here. It doesn't. It commutes.
vendor|The water in there's just warm water. The secret's you leave it alone.
vendor|There's a permit on the side. People have waited years for one of those. I kiss it.
vendor|I know everybody's lunch. I don't know one single name. He's "two with kraut", she's "pretzel, no salt".
vendor|Rain's bad. Cold's good. A cold day with sun, that's my Christmas.
vendor|You know who eats the most? The guys in the suits. Standing up, tie over the shoulder.
vendor|I moved half a block once. Half a block! It took them a month to find me.
vendor|The umbrella's older than my son. He's in college. The umbrella put him there.
vendor|My feet? Don't ask about my feet. Thirteen hours. I've got shoes for the shoes.
vendor|One man buys a hot dog here every day and gives half to that pigeon. Same pigeon. Nine years.
vendor|Mustard first, then the onions, then the kraut. Otherwise it slides. This is engineering.
vendor|Tourists ask, is it good? What am I going to say? It's terrible, have two?
vendor night|Night's different. Night people tip, and night people cry. Sometimes at the same time.
vendor rain|I sell umbrellas when it rains. Same cart. The hot dogs don't mind.
vendor hot|I'm standing next to boiling water in this heat. You want to complain about your office?
news|Nobody buys papers. They buy gum and ask me where the train is. I should sell directions.
news|In the old days I'd be sold out by nine. Now I'm a museum with candy.
news|I open at five. The city at five's like a theater before they let the people in.
news|You learn to read upside down in this job. Backwards too. I get my news from people's faces.
news|Lottery, water, chargers, lottery. Once a week somebody wants an actual newspaper. I give him a little bow.
news|See that window? I've seen three presidents go by through that window. From behind. In cars. But still.
news|I had a fellow ask for change for a hundred to buy a stick of gum. I sold him the box.
news cold|I've got a heater the size of a shoe in here. We take turns, my left foot and my right.
doorman|Thirty years on this door. I've seen babies come in here in a blanket and leave with a mustache.
doorman|I know who's getting divorced before they do. It's the dry cleaning.
doorman|The job's packages now. I used to be a doorman. Now I'm a warehouse with a hat.
doorman|You hold the door, you hail the cab, you hold your tongue. In that order.
doorman|I've walked every dog in this building and I've been bitten by exactly one owner.
doorman|Fourteen families, forty keys and one umbrella. Guess who holds the umbrella.
doorman holiday|December everybody remembers my first name. In January we start over.
doorman rain|Wet days they all run in and shake themselves like dogs. The dogs are more polite.
doorman night|After midnight it's me, the lobby plant and whoever forgot their keys.`,
  // ---------------------------------------------------------------- good to know
  advice: `
|Look at people's shoes. The ones in good shoes don't know the shortcuts.
|If you're lost, look for the water. You're on an island, it can't be far.
|Don't stop at the top of the subway stairs. People have been carried off.
|Learn one super's name, one bodega's cat and one bench. Then you live here.
|If a parking spot looks too good, there's a hydrant. There's always a hydrant.
|Never follow anybody who's following their phone.
|Keep right, keep moving, keep your receipt.
|Buy the umbrella before the rain. It's five dollars at noon and fifteen at ten past.
|A yellow cab with the number lit on the roof's free. If it's dark, stop waving, he's got somebody.
|If the bus is right there, don't run. If you run, it goes. It can smell it.
|If you hear a cyclist yell, don't jump. Stand still. He's already planned around you.
|Count the exits when you come up from the train. Then turn around, because you're facing the wrong way.
|Say thank you to the bus driver. Out the back door, across the whole bus. It counts.
|A closed door with a handwritten sign: read the sign. A closed door without a sign: knock.
wreck|Free advice: get that car looked at. Or buried.
hurt|You should sit down. You're the color of the sidewalk.
rich|You carry that much around with you? Keep it in the front pocket and think poor thoughts.
broke|If you're short, the ferry's free, the parks are free, and libraries are warm.
night|Walk where the bodegas are lit. The guy inside sees everything.
tourist|Bring the other shoes. The ugly ones. Trust me.
tourist|Don't try to see everything. I tried to see everything. I saw a lot of stairs.
tourist|If somebody hands you a free album, it's not free. I have four now.`,
  // ---------------------------------------------------------------- on how you look and what you have just done
  you: `
wreck|Was that you, in that car? I've seen accordions in better shape.
wreck|You drive like you're being graded on noise.
hurt|You're limping. You know you're limping, right?
hurt|You look like you lost an argument with a staircase.
wanted|Uh. There's a police car that's very interested in this block. Just saying. To nobody.
wanted|I don't know you, I didn't see you, and I like your energy.
fought|I saw you fight. Your left's fine. Your judgment's a work in progress.
fought|You're the one from that scuffle. They'll be telling that story at the deli.
fell|Nice fall earlier. I give it an eight. You didn't stick the landing.
wear|I like what you're wearing. I couldn't, but I like it.
wear|Did you get that outfit on purpose? No, no. I'm for it.
ran|You run past here like something's after you. Is something after you?
rich|You walk like somebody whose rent's paid.
broke|You've got the look of a person counting quarters. We've all been there. I'm there.`,
  // ---------------------------------------------------------------- goodbye
  bye: `
|Take care of yourself.
|All right. Watch the bikes.
|Good talk. Don't tell anybody I was nice.
|See you around. Statistically we won't, but see you around.
|Be good. Or be quick.
|Get home safe.
|Okay, I've got to go be late.
|Mind the curb.
|Enjoy it. It's all one big enjoy.
|Later.
sweet|It was really nice to talk to you. I mean it.
sweet|Bye, now. Wear a hat.
gruff|Yeah. Bye.
gruff|That's my ten seconds. You got twelve.
morning|Have a good one. There's a lot of it left.
evening|Have a good night. Eat something.
night|Get some sleep.
rain|Stay dry. Ha.
snow|Walk like a penguin.
cold|Go inside!
hot|Drink some water!
tourist|Goodbye! I'll tell everybody at home I met one!
retired|Say hello to somebody else today. It's good for the plumbing.
parent|Bye! Say bye! They won't say bye.
courier|Gotta fly.
student|Bye. If anybody asks, I was at the library.
musician|Come by some night. There's always a table. That's the problem.
dogs|Say goodbye, Biscuit. Biscuit's not a talker.
friday|Have a good weekend!
holiday|Happy New Year, if I don't see you.`,
  thanks: `
|You're all right, you know that?
|Thank you. Seriously. Nobody ever stops.
|Hey, thanks. That's one for your side.
|You didn't have to do that. I'm glad you did.
|I owe you one. I'll never see you again, but I owe you one.
gruff|Huh. Thanks. Don't make it a thing.
sweet|You just fixed my whole day.
tourist|Thank you! In the guidebook it says nobody helps. I'm going to write to them.`,
  sorry: `
|Hey, no problem. Another time.
|No? Okay. Worth a try.
|That's fine. I'll ask the next one.
gruff|Figures.
sweet|Oh, of course, you're busy. Everybody's busy.`,
  // ---------------------------------------------------------------- passing by: half to themselves, half to you
  pass: `
|...no, the *other* Broadway...
|Excuse me, excuse me, excuse me, thank you.
|I'm walking here. I mean that kindly.
|...and she put it back in the fridge. Empty.
|Is that place still open? No. Of course not.
|I'm not late. The meeting's early.
|Left. No. Left. My left.
|You gonna eat that?
|...so I said, that's not a kitchen, that's a hallway with a stove...
|Beautiful day to be somewhere else.
|...eleven dollars. For *toast*.
|If I sit down now I'll never get up.
|...he said five minutes. In what year...
|Watch your back, watch your back.
|Hello. Oh. I thought you were somebody.
|Smells like somebody's making onions. I'd marry them.
|...no elevator, no closet, but he says it's got "character".
|I had it in my hand. I had it in my *hand*.
rain|Every time. Every time I get my hair done.
rain|Whose idea was suede.
snow|One more week of this and I'm moving to my sister's.
cold|Coldcoldcoldcold.
hot|Is it me or is the street sticking?
nice|Now *this* is what I pay for.
morning|Coffee. Coffee. Coffee. Coffee.
evening|What do we want? Takeout. When do we want it? An hour ago.
night|Last train, last train, last train...
tourist|Look, it's the thing! The thing from the thing!
tourist|Is it this way up, or is this way up?
commuter|If I make this light, I make the train. If I make the train, I'm a god.
student|...it's due when? No. No. It's due *when*?
parent|Hands. Hands! Where are your hands?
parent|We don't lick the city, sweetie.
courier|Behind you! On your left! Your other left!
office|...let's circle back, yes, let's touch base, let's all just lie down...
musician|...two, three, and *in*, no, and *in*...
dogs|Leave it. Leave it. *Leave it.* What is it? Leave it.
jogger|On your left. Sorry. Dying. On your left.
retired|This used to be a bakery. All of this. Bakery, bakery, shoes.
holiday|Who buys a tree on the eighth floor. Who does that. Me.
friday|Friday! Don't talk to me about Monday, Monday's not real.
wreck|Did you see that car? Somebody *drives* that.
hurt|You okay, hon? You should put some ice on that.
wear|Okay, look at *you*.`,
  // two who know each other: one line, the answer from the other side after the bar
  greet: `
|Hey! Look at you! // Look at *you*! We have to get coffee.
|How's your mother? // Loud. She's great. She's loud.
|You still on Tenth? // Still on Tenth. Still no elevator.
|Hey, stranger! // I texted you in March! In *March*!
|Did you get the job? // I got the *interview*!
|There you are! // Don't start, I'm late. How are you?
|I was just talking about you! // I didn't do it.
|You cut your hair! // It was an accident. Is it bad? Don't tell me.
|You moving? // I'm *dreaming*. Where would I go?
|How's the baby? // She's in college, Frank.
|Same time Thursday? // Same time Thursday. Bring the thing.
|Is it cold enough for you? // Every year you say that. Every year.
rain|Nice umbrella! // It's my third today!
morning|Early for you! // It's late for me. I'm coming home.
night|What are you doing up? // Walking you home, apparently.
dogs|Is that Biscuit? He got so big! // He got into the trash.`,
  // two who do not agree, and two who stand together: every // is the other one's turn
  argue: `
|You cut the line! // There was a line? That was a *line*?
|That was my cab! // It stopped for me. It *looked* at me.
|Your dog looked at my dog. // My dog looks at everybody. He's friendly. Unlike some dogs.
|You said five minutes! // I said five minutes *from* there. I was still *at* there.
|It's Sixth Avenue. // It's Avenue of the Americas. Read the sign. // Nobody reads the sign!
|You're standing in the door. // I'm standing *near* the door.
|I had the light! // You had the *hand*. The hand means no!
|You owe me a sandwich. // That sandwich was from March!
|You're walking three across! // We're a family!
|I've been parked here since Tuesday. // That's not something to brag about!
|You honked at me. // I honked *near* you.
|You want to go uptown for dinner? Uptown? // It's four blocks! // It's the principle!
|It's not a bike lane if there's a truck in it. // Tell it to the truck!
|You put ketchup on it. I saw you. // It's a free country. // Not for that!`,
  overheard: `
|So I told her, it's rent or a vacation. // And? // I'm standing here with no tan, what do you think.
|He cooks now. // Who, Danny? // He bought a pan. It has a name.
|The super says Thursday. // Which Thursday? // He wouldn't say.
|My therapist moved to New Jersey. // So who do you talk to about it?
|I walk ten thousand steps a day. // To where? // To the train and back. It's a deep station.
|They raised it again. // How much? // Don't ask. Sit down, then ask.
|I got a plant. // You? // It's been a week. We're both nervous.
|She's moving to Queens. // For the space? // For the dumplings.
|I saw a raccoon on the fire escape. // What'd you do? // I apologized and closed the window.
|My kid got into the school. // That's great! // It starts at seven. A.M.
|He proposed on the ferry. // The free one? // That's how I knew he was good with money.
|I found a chair on the curb. A good one. // With or without friends? // ...I put it back.
|Upstairs bought a drum set. // For the kid? // There's no kid.
|I haven't left the neighborhood in nine days. // Everything you need's here. // That's what I'm afraid of.`,
  // an argument on the phone, one side of it: a small story line by line
  phone: `
|No. No. I said *Lexington*. Who said Madison? Nobody said Madison.
|I'm not yelling. This is my outside voice. I'm outside.
|So whose name's on the lease? Then whose dog is it?
|You want me to calm down? I've been calm since Easter!
|I'm looking at it right now. It's a wall. You sent me to a wall.
|Tell him I said that. No, don't tell him I said that.
|It was in the bag. The *bag* bag. The bag with the other bags.
|I know it's your sister's wedding. It's your sister's *fourth* wedding.
|He measured it? With what? With his *hands*?
|You can't return a haircut, Denise.
|Then who's been watering it? It's *plastic*, Gary?
|I'm five minutes away. Fine. I'm in the shower. I'm in a shower with traffic.
|No, you hang up. No, really. I'd like you to hang up.
|It doesn't matter what the cat wants!
|I sent you a picture of the couch. I sent you a picture of the door. Compare them!
|Put your brother on. Put him on. Hi, sweetheart. Put your *other* brother on.
|I'm not *saying* it's haunted. I'm saying it's cheap and nobody asks why.
|He's a grown man with a tent in the living room!
tourist|Mum? Yes, it's me. No, I'm not being mugged. No. It's lovely. No, Mum.
tourist|It's nine in the morning here! What do you mean, go to bed?
tourist|I'm looking right at it. It's enormous. No, I can't put it on the phone. It's a building.`,
  // ---------------------------------------------------------------- they ask you
  askway: `
tourist|Excuse me! We're looking for {sight}. Which way's that?
tourist|Sorry, do you speak map? We want to get to {sight}.
|Hey, quick one: which way's {sight} from here?
|I'm all turned around. {sight}, is that this way or that way?
sweet|Excuse me, dear, I'm meeting my niece at {sight} and I think I'm walking away from it.
courier|Yo, you know this block? I need to get to {sight}, my phone's at two percent.`,
  askphoto: `
tourist|Excuse me, would you take a picture of us? Me. I'm traveling alone. Of me.
tourist|Hi! Could you? Just press the big button. And get the building in. All of it.
|Hey, sorry, my arms are too short for this view. Could you take one of me?
sweet|Would you mind? My daughter doesn't believe I'm actually here.`,
  photo: `
|Did you get the top in? You got the top in! Perfect.
|I blinked. I always blink. You know what, it's me, I'll keep it.
|That's the best one of the whole trip.
|Oh, that's good. You've got an eye. Two, even.
|My thumb's not in it! It's always my thumb!`,
  dropped: `
|My wallet! Oh, you're a saint. There's four dollars in there and my whole identity.
|I dropped that? I'd lose my head if it weren't for the scarf.
|You ran after me for that? In this town? Who raised you? Thank them.
|Oh thank goodness, that's my bus pass, my library card and a picture of my dog.`,
  // ---------------------------------------------------------------- a cab, a car, a loud street
  hail: `
|Taxi! TAXI! ...He looked right at me.
|Light's on! Your light's on!
|Come on, come on, come on... no? No.
rain|In the rain? I might as well wave at the moon.`,
  loud: `
|Yeah, we heard you! The whole block heard you!
|What's he got under there, a helicopter?
|Slow it down, it's not a movie!
|Very nice! Now do it in the ocean!
retired|In my day it took a parade to make that much noise.`,
  horn: `
|I heard you! They heard you in Jersey!
|What do you want me to do, fly?
|Oh, honk at the *red light*, that'll help.
|My heart! You owe me one heart!
|That's a horn, not a personality!
gruff|Get out and walk, big shot!
sweet|Goodness! All right! All right!
dogs|You scared the dog! Say sorry to the dog!`,
  dodge: `
|Whoa! WHOA!
|There's a *sidewalk* and there's a *street*! Pick one!
|Hey! I live here!
|Are you out of your mind?
|I felt the mirror! I felt the *mirror*!
|You almost made me spill this!
retired|I survived the seventies for *this*?
courier|And they say *I* ride crazy!
tourist|Is that normal? Is that normal here?`,
  dodgebike: `
|Bell! It's got a bell!
|This isn't the tour of France!
|Bike lane's *there*! With the bike painted on it!`,
  crash: `
|Oh! Oh, that's bad.
|Did you see that? Did everybody see that?
|Is anybody hurt?
|Somebody call somebody!
|I got it. I got the whole thing.
|That's going to be expensive.
|I'm a witness. I'm the *best* witness.
|He came out of nowhere. She came out of nowhere. Everybody came out of nowhere.
|There goes the deposit.
|My cousin does bodywork. I'm just saying.
retired|They don't make fenders anymore. That's a napkin.
tourist|Are they making a movie?`,
  gather: `
|What happened?
|No idea, I just saw people standing here.
|Give them some room, folks. More room. Not you, you're fine.
|I heard it was a mattress. Off a truck.
|You get a good one? Send it to me.
|Show's over, nothing to see. What *was* it, though?`,
  run: `
|Go, go, go!
|Nope! Nope nope nope!
|Get inside!
|Run!
|Not my circus!
|I'm not even *from* here!`,
  hide: `
|Is it over?
|I'm fine down here, thank you.
|Tell me when.
|I should've stayed in bed.`,
  // ---------------------------------------------------------------- bumped into, knocked down
  bump: `
|Hey! Use your eyes!
|Excuse *you*.
|Whoa, whoa. It's a big sidewalk.
|Easy! I'm not a revolving door.
|What's the hurry, is there a sale?
|My coffee! ...I didn't have a coffee. But I *could* have.
|Watch it, pal.
gruff|You want to do that again? Slower? So I can enjoy it?
sweet|Oh! Sorry! Wait, why am *I* sorry?
tourist|Oh! We've been jostled! It's in the guide!
commuter|Rookie.
retired|Careful, I'm an antique.
courier|You're lucky I was off the bike.
student|Ow. That's going in the memoir.
dogs|Mind the dog!`,
  angry: `
|Are you *blind*? You hit me! With a *car*!
|My arm! That's my good arm!
|What's the matter with you! That's a crosswalk! That's what the lines are *for*!
|I'm fine. I'm FINE. I'm going to stand here and be fine at you until you apologize!
|I got your plate! I got every number!
|You hit me and you're just going to *stand* there?
|I've lived here all my life and I get hit by *you*?
gruff|Get over here. Get. Over. Here.`,
  shaken: `
|I'm okay. I think I'm okay. Am I okay?
|Give me a second. Everything's still going around.
|Did somebody get my shoe? Oh. It's on my foot.
|I just want to sit here a while.
|I saw the whole sky. There's a lot of it.
|Is this how it is? This is how it is. Okay.
sweet|Don't worry, don't worry, it's only my arm, I've got another.`,
  tripped: `
|I meant to do that.
|Nobody saw that. Right? Nobody saw that.
|Every year they say they'll fix that slab.
|I'm good, I'm good. The sidewalk started it.`,
  // ---------------------------------------------------------------- shoves and fists
  shoved: `
|Hey! What is *wrong* with you?
|Hands off! Hands *off*!
|Did you just push me? Did that just happen?
|Okay. Wow. Okay.
|You touch me again and we'll have a conversation.
sweet|There's no need for that!
tourist|I want to go back to the hotel.
retired|I've got shoes older than you!`,
  shoveback: `
|How do *you* like it?
|There. Now we're both rude.
|Two can walk like that!
|Return to sender!`,
  fight: `
|All right. Come on. Come on, then.
|You picked the wrong corner, friend.
|I did two years of boxing class for this. Tuesdays.
|Hold my coffee. Nobody? Fine.
|Let's go. I've been in meetings *all day*.
|You want it? You got it. Then I've got a dentist at four.`,
  hitgood: `
|Oof. Okay. That one was good.
|Ow! My glasses! I don't wear glasses!
|That's my *talking* side!
|Lucky.`,
  hitland: `
|How's that?
|That's for the shove!
|My grandmother hits harder! She taught me!
|There's more where that came from. Not much, but more.`,
  missed: `
|Stand still!
|Quick little thing, aren't you.
|I'm just warming up.`,
  lost: `
|All right, all right. Enough. You win. I'm sitting down.
|I'm done. I'm going to sit here and rethink my week.
|Okay. Uncle. Aunt. Whoever you want.
|That's it for me. Tell my wife I won.`,
  won: `
|And stay polite!
|You done? You're done. Go put some ice on that.
|Next time just say excuse me.
|No hard feelings. Some hard feelings.`,
  aftershove: `
|You know what? Forget it. Life's short, my break's shorter.
|I'm walking away. This is me, walking away.
|Not worth it. *You* are not worth it.
|I'm calling somebody. I don't know who yet.`,
  watchfight: `
|Hey! Hey, break it up!
|Ooh. That's got to hurt.
|Five on the one in the coat.
|Somebody stop them! After this round!
|Keep the elbows in!
|You're both idiots! Lovely form, though!
|Take it to a parking lot like grown-ups!`,
  copcall: `
|Yeah, hi, there's a fight on {street}. Yes, I'll hold.
|I'm calling the cops! I'm on with them! It's ringing!`,
  call911: `
|Somebody's down! Call an ambulance!
|I've got them on the line, they're sending an ambulance.
|Don't touch anything! Nobody move! ...Not you, sir, you can keep walking.`,
  // the player on the ground
  youfell: `
|Whoa, you all right there?
|You okay? You need a hand?
|Oof. I felt that from here.
|You good? You're good. Walk it off.
|That's what that slab does. It got me in April.
tourist|Should we help? Do we help here?
gruff|Get up, you're blocking the sidewalk.`,
  // ---------------------------------------------------------------- those who stand up and perform
  preacher: `
|Brothers and sisters, slow DOWN! The light will turn green again! It always has!
|You have climbed the escalator, but have you ARRIVED?
|I say unto you: call your mother! CALL her! She is SITTING by that phone!
|Vanity! I see vanity! I see eleven-dollar juice!
|The rent is high, but the sky is HIGHER, and nobody charges for the sky!
|Who among you has held the door today? Who has HELD the DOOR?
|Repent of the leaf blower! Repent of the reply-all!
|You are all late! You are late for the thing that matters, and it is not at TWO O'CLOCK!
|I was lost! I was lost at West Fourth Street for an HOUR! And then I was found!
|Love thy neighbor! Even the one with the drum kit! ESPECIALLY him!`,
  busker: `
|Thank you, thank you. That one's about a parking ticket.
|If you liked it, there's a case. If you didn't, there's also a case.
|This next one I wrote on the F train. It takes forty minutes.
|I take requests. I play what I was going to play, but I take requests.
|Folks, that guitar's paid for. The strings, not so much.
|Thank you! You've been a wonderful three people!`,
  dancer: `
|What time is it? Showtime!
|Ladies and gentlemen, watch your knees, watch your purses, watch THIS!
|If you can't give a dollar, give a smile! If you can't smile, I accept quarters!
|No poles were harmed! Thank you!
|One more! One more, then my mom needs the speaker back!`,
  crowdlike: `
|Okay, that was actually good.
|I'm late, but I'm staying for one more.
|Why isn't he famous?
|I'd put a dollar in, but I've only got a twenty and feelings.
|He was here last week. He's better now.
|My niece takes lessons. She's not doing *that*.`,
  tip: `
|Bless you, friend.
|That's the good stuff! Thank you!
|A dollar! Folks, *that's* how it's done!
|You're keeping me in strings.`,
  // ---------------------------------------------------------------- shops and doors
  shopout: `
|...and they didn't have it in blue.
|Eleven dollars. For a sandwich. It was a good sandwich.
|I went in for one thing.
|They're closing at nine. *Nine*! What is this, the suburbs?`,
  homein: `
|Keys, keys, keys... other pocket.
|Five flights. Here we go.
|Hold the door! ...Thank you!`,
  carout: `
|It's a spot. It's a *legal* spot. Take a picture of me.
|Alternate side's tomorrow. Remind me. You won't remind me.`,
  // ---------------------------------------------------------------- small jobs
  favorask: `
|Actually, yeah. You going that way? I've got a letter for a friend at {to}, and my knee's on strike.
|You know what, you could save my day. This has to get to {to}, and I can't leave here.
|Would you drop something off for me? {to}, it's not far. I'd give you a few bucks.
sweet|Would you? Oh, that's kind. My sister left her keys with me and she's waiting at {to}.
courier|I've got one drop too many. Take this one to {to} and half's yours.
office|I have papers that had to be at {to} ten minutes ago. I'll pay you to be a hero.
retired|My chess partner's at {to} and he's waiting for this move. In writing. We don't do telephones.`,
  favorgive: `
|You're a lifesaver. They'll know you by the envelope.
|Here. Don't shake it.
|Thank you. Go, go, go. But don't run. But go.`,
  favorget: `
|Is that for me? Finally! Here, for your trouble.
|You carried that all the way? Take this, please.
|Oh, that's from them! How are they? Never mind. Here you go.
gruff|You're late. Kidding. Here, take it, don't argue.
retired|Hm. Knight to f6. The old fox. Here, this is for you.`,
  // ---------------------------------------------------------------- directions
  waylead: `
|Easy.
|Okay, so.
|Oh, you're close.
|Sure. Listen.
|I know this one!
|All right, look where I'm pointing.
gruff|You've got a phone, haven't you? Fine.
sweet|Oh, I'll show you.
tourist|I actually know that! I've been lost there twice!
retired|I can tell you how it was in 1971, or how it is now. Now? All right.`,
  wayend: `
|If you hit water, you've gone too far.
|You can't miss it. People do, but you can't.
|I put it on your map. There.
|Follow the people who look like they know. Not the first one. The second.
|Ten minutes if you walk like us. Twenty if you walk like that.
|Take the sunny side.
|If anybody asks, you're a local.
rain|Stay under the awnings, you can nearly make it dry.
night|Stick to the avenue, it's lit.
hot|There's shade on the left side the whole way.`,
  waynone: `
|You know, I've got no idea. And I've lived here all my life. Don't tell anybody.
|There's nothing close, honestly. Not that I'd send a friend to.
|Beats me. Try somebody with a dog, they know everything.
tourist|Me? I'm lost too. We could be lost together.
tourist|I only know the way to the hotel, and that's a guess.
tourist|I have a map, but it's from 1988. My father's.`,
};
/** Every topic as a list of { id, need: [[words]], text, more }. */
export function open(book = BOOK) { const out = {}; let n = 0; for (const k in book) out[k] = book[k].split('\n').filter(Boolean).map((s, i) => { const b = s.indexOf('|'), tags = s.slice(0, b).trim(); n++; return { id: `${k}${i}`, topic: k, need: tags ? tags.split(/\s+/).map((t) => t.split('/')) : [], text: s.slice(b + 1).trim() }; }); out.size = n; return out; }
