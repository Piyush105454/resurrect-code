import { Link } from 'react-router-dom';

export default function Brand() {
  return (
    <Link className="brand" to="/" aria-label="ResurrectCI home">
      <img src="/favicon.svg" alt="" />
      <span>
        Resurrect<span>CI</span>
      </span>
    </Link>
  );
}
