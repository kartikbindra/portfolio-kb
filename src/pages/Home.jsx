import Section from '../components/Section';
import TechStack from '../components/TechStack';
import Experience from '../components/Experience';
import Projects from '../components/Projects';
import OffHoursCard from '../components/OffHoursCard';


const Home = () => {
  return (
    <div className='flex flex-col items-center'>
      <Section />
      <TechStack />
      <Experience />
      <Projects/>
      <div className="mt-12 w-full md:w-[60%] px-4 md:px-0">
        <OffHoursCard />
      </div>
    </div>
  );
};

export default Home;
