import { notFound } from 'next/navigation';

/** Any address without a page, so it gets the "not found" page in the right language. */
export default function Missing() {
  notFound();
}
