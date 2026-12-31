import { readCalendar } from '../astrowaves/web/intake-ical.js';

// A fresh worker per file isolates the calendar parser from the profile,
// limits run time and discards event details as soon as the check ends.
self.onmessage = ({data}) => {
  try {
    const {file,zone,bounds,checkedAt}=data;
    const source=new TextDecoder('utf-8',{fatal:true}).decode(file);
    self.postMessage(readCalendar(source,zone,bounds,checkedAt));
  } catch {
    self.postMessage({outcome:'failed'});
  }
};
