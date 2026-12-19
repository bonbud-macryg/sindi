/-  *sindi, ra=rss-atom
|%
++  m10-floor
  |=  now=@da
  =/  d=date  (yore now)
  =/  mn=@ud  m.t.d
  %+  add  (mul ~m1 (sub 10 (mod mn 10)))
  (year [[a.d y.d] m.d [d.t.d h.t.d mn 0 ~[0x0]]])
::
++  m15-floor
  |=  now=@da
  ^-  @da
  =/  d=date  (yore now)
  =/  mn=@ud  m.t.d
  %-  year
  [[a.d y.d] m.d [d.t.d h.t.d (sub mn (mod mn 15)) 0 ~[0x0]]]
::
++  next-rss-refresh
  ::  next XX:10, XX:25, XX:40, or XX:55 (5 min before each UI refresh)
  |=  now=@da
  ^-  @da
  =/  floor  (m15-floor now)
  =/  candidate  (add floor ~m10)
  ?:  (gth candidate now)
    candidate
  (add floor ~m25)
::
::
::  one icon per quarter hour of a four-hour utc cycle; the ui
::  computes the same step from its clock, see +iconUrl in app.js
++  icon-names  ^-  (list @ta)
  :~  %ring22  %ring23  %ring24  %ring21
      %ring12  %ring13  %ring14
      %ring41  %ring42  %ring43
      %ring34  %ring31  %ring32
      %ring23  %ring24  %ring21
  ==
::
++  icon-step
  |=  now=@da
  ^-  @ud
  =/  d=date  (yore (m15-floor now))
  (add (mul (mod h.t.d 4) 4) (div m.t.d 15))
::
++  icon-name
  |=  now=@da
  ^-  @ta
  (snag (icon-step now) icon-names)
::
++  icon-url
  |=  step=@ud
  ^-  @t
  (crip "/~/scry/sindi/sindi/icon/{(a-co:co step)}.mime")
::
::
::  how many items a fact or default page carries
++  page-size  50
::
::  the url the ui first scries over http; the app keeps a fresh
::  copy of it in eyre's cache so the runtime answers it directly
++  items-url  ^-  @t
  (crip "/~/scry/sindi/sindi/items/0/{(a-co:co page-size)}.json")
::
::  the url a feed's first page lives at in eyre's cache. the knot is
::  (scot %t link), which feedKnot() in app.js rebuilds from the url
++  feed-items-url
  |=  =link:ui
  ^-  @t
  (crip "/~/scry/sindi/sindi/feed/{(trip (scot %t link))}/items.json")
::
::  the newest visible items, as many as fit on a page
++  first-page
  |=  [now=@da items=(list item:ui)]
  ^-  (list item:ui)
  (scag page-size (sort-items (filter-items now items)))
::
++  items-json
  |=  items=(list item:ui)
  ^-  json
  :-  %a
  %+  turn  items
  |=  =item:ui
  ^-  json
  %-  pairs:enjs:format
  :~  ['title' s+title.item]
      ['source' s+src.item]
      ['published' (sect:enjs:format time.item)]
      ['url' s+link.item]
      ['read' b+read.item]
  ==
::
::  newest first; ties sort by url, so pages never skip or repeat an item
++  sort-items
  |=  items=(list item:ui)
  ^-  (list item:ui)
  %+  sort  items
  |=  [a=item:ui b=item:ui]
  ?:  =(time.a time.b)
    (aor link.a link.b)
  (gth time.a time.b)
::
++  filter-items
  |=  [now=@da items=(list item:ui)]
  ^-  (list item:ui)
  %+  skim
    items
  |=(=item:ui (lte time.item (m15-floor now)))
::
++  list-all-items
  |=  feeds=(map link:ui (set item:ui))
  ^-  (list item:ui)
  %-  zing
  %+  turn
    ~(tap by feeds)
  |=  [src=link:ui src-items=(set item:ui)]
  ~(tap in src-items)
::
++  merge-items
  ::  add incoming items to a feed's set, deduplicating by url.
  ::  a reposted item updates the old one's title; the old item's
  ::  url, read status, and time stay as they were.
  |=  [existing=(set item:ui) incoming=(list item:ui)]
  ^-  (set item:ui)
  %+  roll  incoming
  |=  [new=item:ui acc=_existing]
  =/  old=(unit item:ui)
    %-  ~(rep in acc)
    |=  [i=item:ui out=(unit item:ui)]
    ?:(=(link.i link.new) `i out)
  ?~  old
    (~(put in acc) new)
  %-  ~(put in (~(del in acc) u.old))
  u.old(title title.new)
::
++  feed-items-to-ui
  |=  [src=link:ui now=@da feed-item=(each (set item:rss:ra) (set entry:atom:ra))]
  ^-  (list item:ui)
  ?-  -.feed-item
      %&
    %+  turn  ~(tap in p.feed-item)
    |=  =item:rss:ra
    ^-  item:ui
    =/  elems  p.item
    =/  ttl  (murn elems |=(e=item-element:rss:ra ?.(?=([%title *] e) ~ `p.e)))
    =/  lnk  (murn elems |=(e=item-element:rss:ra ?.(?=([%link *] e) ~ `p.e)))
    =/  pub  (murn elems |=(e=item-element:rss:ra ?.(?=([%pub-date *] e) ~ `p.e)))
    :*  ?~(ttl '' i.ttl)
        .n
        src
        ?~(pub now i.pub)
        ?~(lnk '' i.lnk)
    ==
      %|
    %+  turn  ~(tap in p.feed-item)
    |=  =entry:atom:ra
    ^-  item:ui
    =/  elems  p.entry
    =/  ttl  (murn elems |=(e=entry-element:atom:ra ?.(?=([%title *] e) ~ `p.e)))
    =/  lnk  (murn elems |=(e=entry-element:atom:ra ?.(?=([%link *] e) ~ `p.e)))
    =/  pub  (murn elems |=(e=entry-element:atom:ra ?.(?=([%updated *] e) ~ `p.e)))
    :*  ?~(ttl '' i.ttl)
        .n
        src
        ?~(pub now i.pub)
        ?~(lnk '' i.lnk)
    ==
  ==
--
