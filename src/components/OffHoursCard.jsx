import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { offHours } from '../addresses';
import readingData from '../data/offHours/reading.json';

const media = (path) => `${process.env.PUBLIC_URL}/media/${path}`;

// the books on the go, so the card changes when the shelf does
const reading = readingData.items.filter((book) => book.shelf === 'now');
const names = reading.map((book) => book.title);
const nowReading = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
const book = reading[0] || readingData.items.find((b) => b.shelf === 'read') || readingData.items[0];

// The door to off hours: a book, a record and a drawing, one for each room. Light comes in when you point at it.
const OffHoursCard = () => {
  const move = 'absolute transition-transform duration-500 ease-out motion-reduce:transition-none';
  return (
    <Link
      to={offHours}
      className="group relative isolate overflow-hidden rounded-2xl border border-white/10 flex flex-wrap items-center gap-8 p-6 md:p-8 transition-colors duration-500 hover:border-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
    >
      {/* sun through a window, as in the rooms themselves */}
      <span aria-hidden="true" className="absolute -z-10 inset-y-[-20%] right-0 w-3/4 flex gap-2 skew-x-[-24deg] blur-[3px] opacity-40 transition-all duration-1000 ease-out group-hover:opacity-100 group-hover:-translate-x-4 motion-reduce:transition-none [mask-image:linear-gradient(to_right,transparent,#000)]">
        {[0, 1, 2].map((pane) => <span key={pane} className="flex-1 bg-[#ffd58a]/[0.13]" />)}
      </span>

      <span className="flex-1 basis-80 min-w-0">
        <span className="block text-2xl font-semibold">Off hours</span>
        <span className="block mt-2 text-base md:text-lg text-white/70">My bookshelf, the songs I keep going back to, and things I've designed.{nowReading && ` Right now I'm reading ${nowReading}.`}</span>
        <span className="mt-5 inline-flex items-center gap-2 text-lg">
          Take a look <ArrowRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" />
        </span>
      </span>

      <span aria-hidden="true" className="relative flex-none mx-auto w-[230px] h-[150px] xl:mx-5 xl:scale-[1.2]">
        <span className={`${move} left-0 top-5 w-[104px] -rotate-6 group-hover:-translate-x-2 group-hover:-rotate-[9deg]`}>
          <img src={media('creating/loading-by-hand.jpg')} alt="" className="rounded-lg border border-white/20" />
        </span>
        <span className={`${move} left-[122px] top-6 h-[104px] w-[104px] rounded-full group-hover:translate-x-4 bg-[radial-gradient(circle,#111_0_3%,#f6efe2_4%_10%,#ac453e_11%_30%,#0b0b0b_31%_45%,#2c2e31_46%_47%,#0b0b0b_48%_62%,#2c2e31_63%_64%,#0b0b0b_65%)] shadow-lg`} />
        <span className={`${move} left-[72px] top-0 w-[92px] rotate-2 group-hover:-translate-y-2`}>
          <img src={media(book.cover)} alt="" className="rounded-[2px_5px_5px_2px] shadow-[0_10px_24px_-6px_#000]" />
        </span>
      </span>
    </Link>
  );
};

export default OffHoursCard;
