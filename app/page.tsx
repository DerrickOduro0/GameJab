import Ball from "@/components/Ball";
import Bracket from "@/components/Bracket";
import Highlights from "@/components/Highlights";
import Register from "@/components/Register";
import Watch from "@/components/Watch";

export default function Home() {
  return (
    <main>
      <section className="hero band">
        <Ball />
        <div className="in">
          <h1>GameJab Cup</h1>
          <p>Sixteen eFootball Mobile players. One knockout. Every match counts.</p>
          <div className="acts">
            <a className="btn" href="#register">Join the next cup</a>
            <a className="btn alt" href="#bracket">See the bracket</a>
          </div>
        </div>
      </section>
      <Watch />
      <Bracket />
      <Highlights />
      <Register />
    </main>
  );
}
