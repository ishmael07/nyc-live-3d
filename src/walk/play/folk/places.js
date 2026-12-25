// True stories about real corners, told by whoever stands there. Each: latitude | longitude | how far from there it still makes sense, in metres | the story. " // " is a pause.
// Only what is documented (landmark reports, museums, park signs, the city's own pages); where the tale is only a tale it says so.
const STORIES = `
40.7484|-73.9857|230|The Empire State Building went up in thirteen and a half months. At the end they did fourteen floors in ten days. My kitchen took longer.
40.7484|-73.9857|230|That mast on top of the Empire State? It was meant for airships. They'd tie up there, a quarter mile over the street, and you'd walk off on a plank. // The wind had other ideas. They tried it a couple of times and gave up.
40.7484|-73.9857|230|July of '45, thick fog, a bomber flew into the seventy-ninth floor. The building was open again two days later.
40.7499|-73.9878|140|See the bronze fellows with the hammers over the clock? They stood on the roof of the *Herald*, the newspaper. The paper's gone, the building's gone, they still swing at the bell. // People call them Stuff and Guff.
40.7411|-73.9897|170|When the Flatiron went up in 1902 people took bets on how far the pieces would fly when it blew over. // At the tip it's about six and a half feet wide. It's still here, they aren't.
40.7423|-73.9879|150|The Statue of Liberty's arm stood in this park for six years. Just the arm, with the torch, from 1876. You could pay to climb it. That's how they raised money for the rest of her.
40.7527|-73.9772|170|The stars on the ceiling in Grand Central are backwards. East's west. Somebody noticed about a month after it opened. // They left it. It's been wrong since 1913.
40.7527|-73.9772|170|Up on that ceiling in Grand Central there's one little dark patch by the crab. That's how dirty it all was before they cleaned it. They left it so we'd remember.
40.7527|-73.9772|170|Downstairs, by the oyster place, go stand in one corner of the arch and whisper to the wall. Somebody in the far corner hears every word. I proposed like that. She said "What?"
40.758|-73.9855|200|This was Longacre Square, all carriage makers and horses, till 1904. Then a newspaper moved in and got the subway stop named after itself.
40.758|-73.9855|200|The first ball dropped here at New Year's 1907 going into 1908. Iron and wood and a hundred light bulbs. Before that they did fireworks, till the city said enough.
40.7536|-73.9832|130|You're standing on books. There are miles and miles of shelves under that lawn, two floors of them, for the library.
40.7532|-73.9822|140|Where the library is there was a reservoir. Walls fifty feet high, right on Fifth Avenue, and on Sunday everybody walked around on top of them in their good clothes.
40.7531|-73.9812|110|The lions have names: Patience and Fortitude. Mayor La Guardia called them that in the Depression, because that's what he thought we'd need. // Patience's the one on the south side.
40.7587|-73.9787|170|The first tree at Rockefeller Center was put up by the construction workers. Christmas Eve, 1931. They passed the hat and hung paper garlands and tin cans on it, and lined up under it for their pay.
40.7516|-73.9755|140|The Chrysler Building was in a race with a bank downtown. So they built the spire in secret, inside, and one day in October 1929 it came up out of the roof in an hour and a half. // The other fellow'd already celebrated.
40.7489|-73.968|220|The UN's on land that isn't quite New York. International territory, with its own post office. // Before that it was slaughterhouses. Make of that what you like.
40.7488|-73.9714|120|Look at Tudor City: hardly a window on the river side. When they built it in the twenties that view was slaughterhouses and a power plant. Now it's the best view they haven't got.
40.7681|-73.9819|130|When a sign says it's so many miles to New York, it means here. Columbus Circle, the fellow on the column. That's the zero.
40.7705|-73.9745|420|Lost in Central Park? Read the lamppost. The first two numbers are the street you're level with, and if the last one's even you're nearer the East Side. // I've never told a tourist that. You're welcome.
40.7812|-73.9665|900|There's nothing natural about this park. Every lake was dug, every hill was carted in, every last bit of wild was drawn on paper first.
40.7836|-73.9685|230|There was a village here before the park. Seneca Village. Mostly Black families who owned their land, with three churches and a school. The city took it in 1857 for the park. // There's signs up now. For a long time there weren't.
40.7794|-73.9691|170|You know when they say on the radio it's so-and-so many degrees in Central Park? That's from the little castle. They've measured the weather there since 1919.
40.7796|-73.9654|140|That obelisk's about three and a half thousand years old. It came over in 1880, and they rolled it across town from the Hudson. It took 112 days. // So don't complain about the crosstown bus.
40.7805|-73.9817|140|The Ansonia there had a farm on the roof. I mean it. Hundreds of chickens, ducks, and they say a small bear. A bellhop brought the tenants their eggs. The Board of Health put a stop to it in 1907.
40.7725|-73.9835|190|Before Lincoln Center this was San Juan Hill, one of the biggest Black neighborhoods in the city. They cleared seventeen blocks. // They filmed the opening of *West Side Story* in the empty streets.
40.7813|-73.974|190|There's a blue whale hanging in the museum there, ninety-four feet of her. When they redid her they gave her a belly button.
40.7826|-73.959|150|When Mr. Wright drew that museum like a snail, twenty-one painters wrote a letter: you can't hang a straight picture on a slanted, curved wall. // They built it anyway. They tilt.
40.7651|-73.9799|140|Carnegie Hall was going to be knocked down in 1960. A violinist, Isaac Stern, got up a committee and saved it, and the city bought it for five million dollars.
40.7585|-73.976|140|When they started St. Patrick's in 1858 this was so far out of town people called it Hughes's Folly, after the archbishop. // Nobody'd ever walk that far for Mass, they said.
40.7574|-73.9699|90|This grate, or the one that was here: that's where they shot Marilyn Monroe with the white dress and the subway wind. September 1954, one in the morning, a couple of thousand people watching.
40.7585|-73.9703|130|That tower on the four big stilts? In 1978, a year after it was finished, they found out a strong wind could knock it down. They welded it up at night, for weeks, and didn't say. // It came out in 1995.
40.7567|-73.9545|260|The Queensboro Bridge had a trolley till 1957. It stopped in the *middle* of the bridge, and you took an elevator down to the island.
40.7607|-73.9506|330|The tram to Roosevelt Island was supposed to be temporary. Till the subway came. That was 1976. // The subway came in '89. Try and take the tram away from them now.
40.7722|-73.9402|300|There was an asylum on this island. In 1887 a reporter, Nellie Bly, got herself locked up in it for ten days and wrote it all down. They had to change things after that. That eight-sided tower's what's left.
40.7762|-73.9432|170|The mayor's house, up there: a merchant built it in 1799 as a place in the country. The country! On Eighty-Eighth Street!
40.7506|-73.9935|190|The old Penn Station was pink granite and glass, as big as a cathedral. They tore it down in 1963. People were so angry the city finally made a law to protect buildings. // Two of the stone eagles are still out front on Seventh. Say hello.
40.748|-74.0048|230|The last train on the High Line ran in 1980. Three cars. Frozen turkeys.
40.7510|-74.0022|330|The freight trains used to run right down the street here. Tenth Avenue. They called it Death Avenue. So the railroad hired men on horseback to ride ahead and wave a red flag. The West Side cowboys. // Till 1941!
40.7424|-74.0061|150|That market was a cookie factory. The whole block. The most famous black-and-white sandwich cookie in the world was thought up in there, in 1912. Some days I swear you can smell it.
40.7359|-73.9906|150|Everybody thinks Union Square's about labor unions. It's not, it's just where the roads came together. // But the first Labor Day parade did come up here, in 1882. So everybody's right.
40.7348|-73.9900|90|That wall of numbers over there? For years it counted the day from both ends, hours since midnight and hours till midnight. Hardly anybody ever worked out it was a clock.
40.7379|-73.986|130|That park's locked. You need a key, and only the houses around it have keys. A few hundred of them. // I've lived near here thirty years and I've been in twice, both times with a dog.
40.7305|-73.9874|130|Peter Stuyvesant's under that church. The one with the wooden leg. This was his farm. *Bowery*, that's just Dutch for farm.
40.7300|-73.9884|80|Get out a compass on Stuyvesant Street. It runs true east and west. It's the rest of Manhattan that's crooked.
40.7264|-73.9818|140|That big elm in the park: October 1966, some people sat down under it and chanted Hare Krishna. First time outdoors in this country, they say. People still leave flowers.
40.7294|-73.9905|130|When Peter Cooper built that school in the 1850s, he put in an elevator shaft. Nobody'd invented a safe elevator yet. He just figured somebody would. // He made it round, so they had to build him a round one.
40.7294|-73.9905|130|Lincoln gave a speech in the basement there in February 1860. A nobody from Illinois. By the end of the year they'd elected him.
40.7318|-73.9914|120|You see how Broadway bends right here? The story is, there was an old farmer, Brevoort, who wouldn't let them through his land. Some say it was his favorite tree. // I don't know if it's true, but the street's still crooked.
40.7185|-73.9903|130|Ninety-seven Orchard Street. Something like seven thousand people lived in that one house, from the 1860s to 1935. Twenty rooms, no, twenty *apartments*. // My rent's too high, but I've got my own sink.
40.7146|-73.9889|150|That's Seward Park. The first playground in the country built and run by a city, 1903. The first day so many kids came they broke down the gates.
40.7144|-73.9981|80|Doyers Street. That bend in the middle, the papers called it the Bloody Angle, for the gangs. You couldn't see who was waiting around the corner. // Now it's a barber, a barber and a barber.
40.7156|-74.0003|130|This was the Five Points. Worst slum in the country. Dickens came to look at it in 1842, with two policemen, and he'd seen a few.
40.7143|-74.0022|140|There was a lake here. Sixty feet deep, cleanest water on the island. They turned it into a sewer, then they filled it in, then they built a jail on it. // The jail sank.
40.7145|-74.0043|120|In 1991 they were digging for an office building, and found a cemetery. Africans, enslaved and free, from the 1690s on. Fifteen thousand people, maybe. The city'd just forgotten. // Go in and look at the monument. It's quiet in there.
40.7128|-74.0058|130|There's a subway station right under us that's been closed since 1945. The first one, from 1904. Chandeliers, skylights, the works. // Stay on the 6 past the last stop and look out the window. It goes right through.
40.7124|-74.0082|120|That tower there, with all the lace on it, was the tallest in the world in 1913. The man sold things for a nickel and a dime, and he paid for it in cash.
40.7061|-73.9969|400|The man who drew the Brooklyn Bridge died before it started, and his son got so sick he had to watch from his window. So his wife ran it, Emily Roebling. Eleven years. // She was the first one across, with a rooster in her lap.
40.7061|-73.9969|400|Nobody trusted this bridge. So in May of 1884 a circus walked twenty-one elephants over it. After that everybody shut up.
40.7033|-73.9888|180|Dumbo: Down Under the Manhattan Bridge Overpass. The artists who lived here picked it because it sounded so silly no developer'd ever want it. // Well.
40.7067|-74.0100|120|There was a wall. On Wall Street. The Dutch put it up in 1653, a wooden one, against the English and everybody else. The English took it down and kept the name.
40.7069|-74.0104|80|Look at the stone on that corner, 23 Wall. Those holes are from a bomb. September 1920, a horse and a wagon, thirty-eight people. They never found out who. // The bank never fixed the holes. On purpose.
40.7074|-74.0102|100|Washington was sworn in right there, on the balcony. April 1789. New York was the capital. For about a year. We don't bring it up more than once a day.
40.7068|-74.0092|130|The stock exchange started under a tree. A buttonwood, on this street. Twenty-four men signed a paper in 1792, and half of them were just there for the shade, if you ask me.
40.7042|-74.0103|90|Stone Street's called that because it was one of the first ones they paved. 1658. The story is a brewer's wife got tired of the dust.
40.7049|-74.0137|100|See that fence around Bowling Green? It's the real one, from 1771. There were crowns on the posts, and in July '76 they sawed them off, and pulled down King George, and melted him into musket balls. // Feel the tops. They're still rough.
40.7055|-74.0134|80|Nobody ordered that bull. The sculptor made it with his own money and dropped it in front of the stock exchange one night in December 1989. Three and a half tons. It got towed. Then everybody missed it.
40.7034|-74.0113|100|December 1783, the war's over, Washington had his officers up in that tavern to say goodbye. Grown men in tears. Then he took a boat home.
40.7081|-74.0121|120|Trinity's steeple was the highest thing in this city till 1890. Sailors steered by it. // Hamilton's in the yard, on the Rector Street side. People leave him coins.
40.7113|-74.0092|120|St. Paul's there has been standing since 1766. Fire of 1776, everything around it burned. The towers came down right across the street, and they say it didn't lose a window.
40.7115|-74.0133|190|One of the trees in there's different, a pear. They found it in the rubble, burned, with one living branch. It spent nine years getting well in the Bronx and came back. // I go and look at it in April.
40.7036|-74.0168|150|That round fort in the Battery was out in the water once. Then it was a theater. Then it was where immigrants landed, before Ellis Island, eight million of them. Then an aquarium. // It's had more jobs than me.
40.7115|-74.0162|230|You're standing on the hole they dug for the Trade Center. They poured the dirt into the river and called it Battery Park City.
40.7063|-74.0036|140|Pearl Street was the shore. It's named for the oyster shells. Everything from there to the river is dirt, garbage, and old ships somebody sank to build on.
40.7196|-74.0011|160|Canal Street had a canal. Forty feet wide, trees on both sides. It was supposed to be like Amsterdam. It smelled so bad they put a lid on it.
40.7232|-74.0007|210|These fronts are iron. Try it with a magnet. They cast them in pieces, like a kit, and bolted them on. You could order a palace out of a catalog.
40.7232|-74.0007|210|They nearly ran an expressway through here. Ten lanes, right down Broome Street. The neighbors fought it for years and won, in 1969. // Every time I see a shoe store I think: well, still better.
40.7253|-73.9969|170|It's HOW-ston. Not like the one in Texas. That one's a general, this one's a fellow from Georgia who married well. // Say it wrong and the price goes up.
40.7236|-73.9956|110|That's the old St. Patrick's, from before the one uptown. There are tombs under it. And the wall around it's there because they once had to defend the place from a mob.
40.7191|-73.9973|140|The San Gennaro feast started in 1926, as one day, on one block. Now it's eleven days and you can't get your car out.
40.7308|-73.9973|140|Washington Square was a cemetery. For the poor, and for yellow fever. Something like twenty thousand people are still down there, under the chess players.
40.7312|-73.9972|100|One winter night in 1917 some artists got up on top of that arch with lanterns and hot water bottles and declared the Village a free and independent republic. // I don't think anybody ever took it back.
40.7302|-74.0007|90|Minetta Lane's crooked because there was a brook here. There still is, they say. It's just in the basements now.
40.7338|-74.002|100|June of 1969, the police raided the bar here once too often, and that night people didn't go home. Six nights. That's why there's a parade, everywhere, every June. // The park across the way's a national monument now.
40.7338|-74.0031|60|Look down, at the corner where the cigar shop was. That little triangle in the sidewalk. The city took the man's building for the subway and missed a piece the size of a pizza slice. He wouldn't give it to them. It says so, in tiles. 1922.
40.7314|-74.0052|80|75 and a half Bedford Street. Nine and a half feet wide. The narrowest house in town. Edna St. Vincent Millay lived in it. The poet. You'd have to be a poet.
40.7347|-73.9992|110|That library with the tower was a courthouse. In 1885 some architects voted it the fifth most beautiful building in the country. In the fifties they wanted to tear it down. // The neighbors started by fixing the clock.
40.7443|-73.9969|110|The Chelsea Hotel's from 1884. It was one of the tallest buildings in town. After that it was mostly poets who couldn't pay, and a manager who let them.
40.7492|-73.9814|90|In the panic of 1907 Mr. Morgan locked all the big bankers in his library here, overnight, and put the key in his pocket. They signed at a quarter to five in the morning. // I've been in meetings like that.
40.8075|-73.9626|230|Before Columbia moved up here this was the Bloomingdale Insane Asylum. One of the old houses is still on campus. // I went to school there. It fits.
40.8038|-73.9619|170|St. John the Divine. They laid the first stone in 1892 and it's still not done. Everybody up here calls it St. John the Unfinished.
40.8134|-73.963|150|Who's buried in Grant's Tomb? // Nobody. They're above the ground. He and Julia, both.
40.8156|-73.9583|180|The 1 train comes up into the air here because the ground drops away. It's a crack in the rock. Hundred and Twenty-Fifth runs right along it, that's why it's crooked.
40.81|-73.9501|120|The Apollo opened in 1914 and wouldn't let Black people in. In Harlem! From 1934 it was a different place. Then came Amateur Night, and a girl of seventeen who was going to dance, and got scared, and sang. // Ella Fitzgerald.
40.8180|-73.9437|120|Strivers' Row. Look at the gateposts in the back alley: "Private road. Walk your horses." It still says it. And I do.
40.8214|-73.9472|110|Hamilton's house has moved twice. The whole house. The last time, in 2008, they had to lift it over a church porch. // He only lived in it two years.
40.8345|-73.9386|130|That mansion's from 1765, the oldest house in Manhattan. Washington had his headquarters in there for a month. // And that little wooden street next to it's no movie set, people live there.
40.8503|-73.947|230|There's a little red lighthouse down under the bridge. They were going to sell it off for scrap. Then the children who'd read the book about it wrote letters. // It's still there. Children, one; city, nothing.
40.8517|-73.9527|430|The George Washington Bridge was supposed to be covered in granite. Then came the Depression, and people decided they liked the steel. // It's got fourteen lanes, and I've been stuck in all of them.
40.8529|-73.9381|110|You're at the top. That rock in the park's the highest natural spot in Manhattan. 265 feet. Somebody ought to sell water.
40.8649|-73.9317|200|The Cloisters are bits of real old monasteries, from France mostly. Rockefeller paid for it. And he bought the cliffs across the river, too, so nobody'd ever spoil the view. // That's what I call a neighbor.
40.8727|-73.9255|330|This hill's the last real forest on the island. Nobody planted it. There's caves in the rocks where the Lenape used to stay.
40.8674|-73.9229|100|That farmhouse's from about 1784. Broadway and 204th! The last one of its kind in Manhattan. It had apple trees out to the river.
40.8424|-73.9302|210|The High Bridge's the oldest bridge we've got, 1848. It wasn't for people. It was for water. It carried the drinking water for the whole city, forty miles, all of it downhill.
40.8044|-73.9437|150|There's an iron tower up on that hill in the park. A man sat in it day and night looking for smoke, and rang the bell. 1857. There were eleven, that's the last one.
40.6961|-73.9977|190|The highway's under your feet. Under the Promenade, two decks of it. They'd wanted to put it straight through the neighborhood, and the neighborhood said the usual things. // For once we got a view out of it.
40.6995|-73.9934|100|That church was a stop on the Underground Railroad. They called it the Grand Central Depot. Lincoln came and sat in a pew. It's marked.
40.6927|-73.9903|130|That's not a borough hall, whatever it says. It's Brooklyn's *City* Hall. We were our own city till 1898. My grandfather called it the Great Mistake.
40.6903|-73.9899|100|There's a subway station down there nobody took. They closed it in 1946. So now it's the museum, with all the old trains, and they still roll.
40.6900|-73.9950|130|There's a train tunnel under Atlantic Avenue from 1844. Everybody forgot it. In 1980 some kid, twenty years old, read about it, went down a manhole and dug through. // There it was.
40.6917|-73.9755|150|Under that column are the prison ship martyrs. Eleven and a half thousand Americans who died on British ships in the bay out there. More than in all the battles of that war.
40.7003|-73.9697|330|Seventy thousand people worked in the Navy Yard in the war. They built the *Missouri* here, the one where Japan signed. // My aunt welded. She kept the mask.
40.7135|-73.9715|330|The Williamsburg Bridge was the longest of its kind in the world for twenty-one years. And nobody ever wrote it a poem. // I think about that.
40.6784|-73.9899|110|That bridge on Carroll Street slides sideways. On rails, with cables, like a drawer. 1889. There are four left in the country.
40.6741|-73.9701|200|The two men who drew Central Park drew Prospect Park after it. Olmsted and Vaux. Ask anybody in Brooklyn which one they got right.
40.6642|-73.9700|430|The first big battle after the Declaration of Independence was right here. August 1776. We lost. // Washington got nine thousand men away over the river in one night, in the fog.
40.6583|-73.9944|260|Before there were parks, people came to this cemetery for a picnic. Half a million a year in the 1860s. Only Niagara Falls had more. // And look up at the gate. The green ones are parrots.
40.5755|-73.9707|430|The hot dog's from here. Charles Feltman had a pie wagon on this beach, and put a sausage in a roll, in 1867 or thereabouts. So people wouldn't need a plate.
40.5745|-73.9780|330|There was a sideshow here with babies. Tiny ones, born too early, in glass incubators. Twenty-five cents. The hospitals wouldn't do it, so the doctor did it here, for forty years, and the quarters paid the nurses. // He saved thousands.
40.5745|-73.9780|430|The Cyclone's from 1927. Wood. The first drop's eighty-five feet. I went on it once. I left something up there, I think it was my youth.
40.6744|-73.9259|170|Weeksville. Free Black families bought this land and built their own town, from 1838. It was so forgotten that in 1968 two men found the old houses from an airplane. // They're there, down Hunterfly Road.
40.6649|-73.9578|150|Those apartment towers? That's Ebbets Field. April 15th, 1947, Jackie Robinson played first base right about there. // There's a plaque. It's small.
40.6745|-73.9440|130|The very first children's museum in the whole world's right here. 1899. Before that, children just got told not to touch.
40.6189|-74.0070|430|In December this neighborhood goes crazy with lights. One lady started in the eighties. The neighbors complained. Now it's the neighbors, too.
40.6066|-74.0447|600|The towers of that bridge are an inch and five-eighths farther apart at the top than at the bottom. Because the earth's round. // That's how big it is.
40.7466|-73.8448|430|This was the city dump. Mountains of ash, it's in *Gatsby*. They leveled it for the World's Fair in '39. That globe's from the next one, in '64. Twelve stories of steel.
40.7629|-73.8248|180|Freedom of religion, that's from Flushing. In 1657 thirty people here wrote to Stuyvesant: leave the Quakers alone. // They weren't even Quakers.
40.7513|-73.8850|170|The word game with the little letter tiles was worked out by a man from around here, in the Depression. He played it in the church on Eighty-First. // The street sign has the points on it.
40.7545|-73.8616|170|Louis Armstrong lived on 107th Street here. A regular house. He could've lived anywhere. He'd sit on the steps and teach the kids the trumpet.
40.7569|-73.9240|180|They made movies here before Hollywood was much. That studio on Thirty-Fifth Avenue opened in 1920.
40.7795|-73.9240|330|That water's Hell Gate. It sank hundreds of ships. So in 1885 the army packed a rock out there with a hundred and fifty tons of explosives and blew it up. They felt it in Princeton.
40.8296|-73.9262|230|The old Yankee Stadium was across the street, where the ball fields are now. Same grass, sort of. Kids slide into second where the big fellows did.
40.8275|-73.9220|330|The Grand Concourse was drawn by a Frenchman, from Lorraine. He wanted the Champs-Elysees, only longer. // He got the longer.
40.8469|-73.9247|180|1520 Sedgwick Avenue. August 11th, 1973, a girl wanted money for school clothes, so her brother played records in the rec room. He kept going back to the part with the drums. // That's hip-hop. That's the address.
40.8653|-73.8944|140|Edgar Allan Poe lived in that little white house. For his wife's lungs, for the country air. She died there. He wrote "Annabel Lee". // A hundred dollars a year, and he couldn't always pay.
40.8545|-73.8884|170|They were all pushcarts on this street. Then in 1940 La Guardia put up the market and said, inside, everybody. They're still in there arguing about it.
40.8506|-73.8770|430|There were hardly any buffalo left out West. So in 1907 the zoo here sent fifteen of theirs, on a train, to Oklahoma. // There are buffalo out there now whose family's from the Bronx.
40.8468|-73.7866|430|City Island. They built the boats that won the America's Cup here. If you were born on the island you're a clam digger. If you moved here you're a mussel sucker. I'm a mussel sucker. Forty years.
40.8912|-73.8948|250|That stone house in the park's from 1748. The oldest one in the Bronx. When the British came the family hid the city's records in the hill behind it.
40.6437|-74.0736|200|The ferry's been free since 1997. Before that it was fifty cents, before that a quarter, before that a nickel. It's the only thing in this city going in that direction.
40.6425|-74.1024|250|This was a home for old sailors. "Aged, decrepit and worn-out", that's how it was written down. Nearly a thousand of them, with a view of the ships.
40.5028|-74.2534|250|September 1776, Franklin and Adams came to that house to talk peace with the British. It took three hours. // It took seven more years.
40.6892|-74.0445|330|She was brown. Copper, like a penny. It took about twenty years till she was green all over. Congress even put up money to paint her, and people wouldn't have it.
40.6995|-74.0396|330|Twelve million people came through that hall. On the busiest day, in 1907, it was over eleven thousand. And nobody's name was changed there, whatever your uncle says. They read it off the ship's list.
40.7638|-73.9918|330|Hell's Kitchen. Ask ten people why it's called that and you'll get eleven stories. The real estate people tried "Clinton" for a while. It didn't take.
`;
/** x and y in metres of the local frame. */
export function open(local) { return STORIES.trim().split('\n').map((s, i) => { const [lat, lng, r, ...t] = s.split('|'), [x, y] = local(+lng, +lat); return { id: `at${i}`, topic: 'place', x, y, r: +r, need: [], text: t.join('|') }; }); }
/** What one would send a stranger to: the name as it is said, where it is, how far it is worth going. */
export const SIGHTS = [['the Empire State Building', -73.9857, 40.7484], ['Times Square', -73.9855, 40.758], ['Grand Central', -73.9772, 40.7527], ['Bryant Park', -73.9832, 40.7536], ['the Flatiron Building', -73.9897, 40.7411], ['Union Square', -73.9906, 40.7359], ['Washington Square', -73.9973, 40.7308], ['the High Line', -74.0048, 40.748], ['Rockefeller Center', -73.9787, 40.7587], ['the big library on Fifth', -73.9812, 40.7531], ['Columbus Circle', -73.9819, 40.7681], ['Lincoln Center', -73.9835, 40.7725], ['the park, the lake side', -73.9718, 40.7755], ['the Natural History museum', -73.974, 40.7813], ['the Met', -73.9632, 40.7794], ['the Guggenheim', -73.959, 40.783], ['the tram to Roosevelt Island', -73.9642, 40.7614], ['Trinity Church', -74.0121, 40.7081], ['the bull', -74.0134, 40.7055], ['the Battery', -74.0168, 40.7036], ['the Seaport', -74.0036, 40.7063], ['the Brooklyn Bridge, the walk up', -74.0044, 40.7122], ['City Hall Park', -74.0066, 40.7127], ['Tompkins Square', -73.9818, 40.7264], ['the Promenade', -73.9977, 40.6961], ['the water in Dumbo', -73.9906, 40.7041], ['Fort Greene Park', -73.9755, 40.6917], ['Grand Army Plaza', -73.9701, 40.6741], ['the Brooklyn Museum', -73.9636, 40.6712], ['Green-Wood, the gate', -73.9944, 40.6583], ['the boardwalk', -73.978, 40.5732], ['Domino Park', -73.9682, 40.7146], ['Gantry Plaza, by the river', -73.9583, 40.7472], ['Astoria Park', -73.924, 40.7795], ['the Unisphere', -73.8448, 40.7466], ['the Apollo', -73.9501, 40.81], ['Riverside Church', -73.963, 40.8118], ['St. John the Divine', -73.9619, 40.8038], ['the Cloisters', -73.9317, 40.8649], ['the High Bridge', -73.9302, 40.8424], ['the little red lighthouse', -73.947, 40.8503], ['Yankee Stadium', -73.9262, 40.8296], ['Arthur Avenue', -73.8884, 40.8545], ['the zoo', -73.877, 40.8506], ['Poe\'s cottage', -73.8944, 40.8653], ['the ferry', -74.0736, 40.6437], ['Snug Harbor', -74.1024, 40.6425]];
