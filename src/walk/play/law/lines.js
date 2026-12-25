// What officers, callers and people who help say. New York: dry, quick, never mean.
export const OFFICERS = ['Moreno', 'Quinn', 'Adeyemi', 'Kowalski', 'Reyes', 'Lam', 'Baptiste', 'Odell', 'Singh', 'Haddad', 'Rossi', 'Nguyen', 'Freeman', 'Katz', 'Delgado', 'Petrov', 'Okafor', 'Brennan'];
export const LINES = {
  stop: ['Hey. Over here a second.', 'Excuse me. A word.', 'You. Yes, you. Hold on.', 'Got a minute? You do now.', 'Hang on a second, boss.'],
  pull: ['Pull over. Right side, please.', 'You in the car. Pull it over.', 'Pull over. No, not the bus lane.'],
  chase: ['Stop right there!', 'Hey! Hey! Stop!', 'Do not make me run!', 'I just had lunch! Stop!', 'Police! Stay where you are!', 'These are new shoes!'],
  grab: ['Easy. Easy!', 'Got you.', 'Stop pulling!', 'Hold still!', 'That is far enough.'],
  reel: ['Oh, come on!', 'Hey!', 'Unbelievable.', 'My back!'],
  door: ['Out of the car!', 'Turn it off! Out!', 'Open the door!'],
  lost: ['Where did he go?', 'Went that way. Or that way.', 'Lost them. Of course I did.', 'Check the subway.', 'Anybody see where they went? No? Great.'],
  clear: ['Forget it. Everybody go eat something.', 'All right, all right. Show is over.', 'They will be back. They always come back.', 'Resume. And somebody get me a slice.'],
  watch: ['All right, what happened here?', 'Everybody all right? Anybody not all right?', 'Folks, keep it moving. Nothing to film.', 'Who had the light? Nobody? Of course.'],
  beat: ['Morning.', 'How you doing.', 'Stay on the sidewalk, please.', 'Bathroom? Try the library.', 'No, I do not know where the good pizza is. Everybody asks. Around the corner.', 'Enjoy the city. Watch your bag.', 'You lost? You look lost. That is fine, everybody is.', 'That street is closed. Which one? Pick one.'],
  radio: ['Central, be advised, I have a visual.', 'Central, on foot, eastbound. No. Westbound.', 'Show me responding.', 'Units, slow it down, there are kids out here.', 'Central, he cut across the hydrant side. Again.', 'Any unit near the avenue. Any unit. Hello?'],
  block: ['Nobody goes through! Except bicycles. They never listen.', 'Road is closed!', 'Turn around!'],
};
/** What an officer says when he has walked up to you, by what it is about. */
export const WHY = {
  speed: ['You know how fast that was? I had to hold on to my coffee.', 'Twenty-five. That is the limit. Two, five. You did more like both of them together.', 'Where is the fire? I would know, they are two blocks over.'],
  red: ['That light was red. They have been red like that since 1920.', 'Red means stop. It is not a suggestion with a color.'],
  cab: ['You owe a man for a ride. He told me about it for four minutes.', 'A cab is not a bus with feelings. You pay for it.'],
  fare: ['Nice jump. That is a hundred dollars.', 'The turnstile is not a hurdle. This is not the Olympics.'],
  shove: ['People are complaining. You keep running into them. On purpose.', 'It is a sidewalk, not a football field.'],
  fight: ['Everybody has a bad day. You are not supposed to hand it out.', 'Hands to yourself. Did nobody tell you?'],
  hit: ['You hit somebody. With a car. They are allowed to be here too, you know.', 'A person is not a speed bump.'],
  car: ['Funny thing. This car has an owner, and she is on the phone with us.', 'Is this your car? Take your time.'],
  crash: ['You hit a car and kept going. We have a word for that. It is a long word on a form.', 'That was a mirror. And a door. And a taxi.'],
};
export const EXCUSE = { yes: ['Fine. I am off in ten minutes and the form has four pages. Go.', 'That is the worst excuse I heard all day, and I work here. Get out of here.', 'You know what? Go. Before I change my mind.'], no: ['Creative. That is also twenty-five dollars more.', 'My kid does that better. No.', 'I wrote that one down for the guys. Still a ticket.'] };
export const EXCUSES = ['My phone said this way', 'I am late for a job interview', 'I am from New Jersey', 'My grandmother is waiting with dinner', 'I thought this was a movie set'];
export const PAID = ['Have a good one. Slowly.', 'Pleasure. Not really, but have a nice day.', 'That goes to the city. You will never see it again.', 'Keep the yellow copy.'];
export const FLEE = ['Every time. Every single time.', 'Oh, now you run?', 'Really? In those shoes?'];
export const CALLER = ['Yes, police? Yes. Right in front of me.', 'Hello? I want to report something.', 'Yeah, hi, there is a person here who...', 'I am calling. I am calling right now!'];
export const TALKED = { yes: ['You know what, it is not my business.', 'Fine. But I saw it.', 'Hold on. No. No, false alarm. Sorry. Have a good day.'], no: ['No. Absolutely not.', 'You think I am for sale? I pay four thousand a month here.', 'I am still on hold anyway. I am not hanging up now.'] };
export const MEDIC = ['Hi there. I am going to need you not to move.', 'What hurts? Besides everything.', 'Any idea what day it is? Tuesday? Close.', 'You are fine. You are going to be fine.', 'Can you wiggle that? Great. Not the other one? Also great.', 'Insurance? Never mind. Breathe first.'];
export const FIRE = ['Somebody made toast. Four floors of toast.', 'Smoke detector and a burnt pizza. Same address as last week.', 'It is out. It was a candle. It is always a candle.', 'Go ahead, take a picture of the truck. Everybody does.', 'Lithium battery. Charge it outside the bedroom, tell your friends.', 'Dryer lint. I am telling you. Clean the lint.'];
export const pick = (L, r = Math.random) => L[Math.floor(r() * L.length) % L.length];
