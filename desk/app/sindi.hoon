/-  *sindi, ra=rss-atom
/+  rss-sub, verb, default-agent, *sindi
::
|%
+$  versioned-state
  $%  state-0
  ==
::
+$  state-0  [%0 feeds=(map link:ui (set item:ui))]
::
+$  card  card:agent:gall
--
::
=|  state-0
=*  state  -
::
^-  agent:gall
=<
%+  verb  |
%-  agent:rss-sub
|_  =bowl:gall
+*  this  .
    def   ~(. (default-agent . %.n) bowl)
::
++  on-init
  ^-  (quip card _this)
  :_  this
  ;:  weld
    (cache-recent-items now.bowl feeds)
    (cache-icons bowl)
    ^-  (list card)
    :~  :*  %pass   /update/feeds
            %agent  [our.bowl q.byk.bowl]
            %watch  /rss-sub/feeds
        ==
        :*  %pass  /sindi/kickoff
            %arvo  %b
            %wait  (add ~m10 (m10-floor now.bowl))
        ==
    ==
  ==
::
++  on-watch  |=(=path `this)
++  on-save   !>(state)
::
++  on-load
  |=  old=vase
  ^-  (quip card _this)
  =/  saved  !<(versioned-state old)
  ?-  -.saved
      %0
    :_  this(state saved)
    %+  weld  (cache-recent-items now.bowl feeds.saved)
    (cache-feeds now.bowl feeds.saved)
  ==
::
++  on-poke
  |=  [=mark =vase]
  ^-  (quip card _this)
  ?+    mark  (on-poke:def mark vase)
      %sindi-action
    =/  act  !<(action vase)
    ?-    -.act
        %add-feeds
      :_  this
      :~  :*  %pass  /ui/add-feeds
              %agent  [our.bowl q.byk.bowl]
              %poke   %rss-sub
              !>([%add-feeds links.act])
          ==
      ==
    ::
        %del-feed
      :_  this
      :~  :*  %pass  /ui/del-feed
              %agent  [our.bowl q.byk.bowl]
              %poke   %rss-sub
              !>([%del-feed link.act])
          ==
      ==
    ::
        %mark-read
      =/  updated-feeds=(map link:ui (set item:ui))
        %-  ~(gas by *(map link:ui (set item:ui)))
        %+  turn
          ~(tap by feeds)
        |=  [src=link:ui src-items=(set item:ui)]
        :-  src
        %-  silt
        %+  turn
          ~(tap in src-items)
        |=  =item:ui
        ?.  =(link.act link.item)
          item
        item(read .y)
      ::
      ::  recache only the feeds that hold the item
      =/  touched=(map link:ui (set item:ui))
        %-  ~(rep by updated-feeds)
        |=  [[src=link:ui src-items=(set item:ui)] acc=(map link:ui (set item:ui))]
        ?:  =(src-items (~(got by feeds) src))
          acc
        (~(put by acc) src src-items)
      :_  this(feeds updated-feeds)
      %+  weld  (cache-feeds now.bowl touched)
      (cache-recent-items now.bowl updated-feeds)
    ==
  ==
::
++  on-peek
    |=  =(pole knot)
    ^-  (unit (unit cage))
    ?+  pole
      (on-peek:def pole)
    ::
    ::  .^(json %gx /=sindi=/sindi/items/json)
    ::  .^((list item:ui:sindi) %gx /=sindi=/sindi/items/noun)
      [%x %sindi %items ~]
      %-  some
      %-  some
      :-  %sindi-items
      !>  ^-  (list item:ui)
      %+  filter-items
        now.bowl
      (list-all-items feeds)
    ::
    ::  .^(json %gx /=sindi=/sindi/items/0/50/json)
    ::  .^((list item:ui:sindi) %gx /=sindi=/sindi/items/0/50/noun)
      [%x %sindi %items offset=@ count=@ ~]
      %-  some
      %-  some
      :-  %sindi-items
      !>  ^-  (list item:ui)
      %+  scag  (slav %ud count.pole)
      %+  slag  (slav %ud offset.pole)
      %-  sort-items
      %+  filter-items
        now.bowl
      (list-all-items feeds)
    ::
    ::  one feed's first page; the link is (scot %t url). eyre caches
    ::  every feed's page, so over http this is a fallback
    ::  .^(json %gx /=sindi=/sindi/feed/~~https~3a.~2f.~2f.example~.com/items/json)
      [%x %sindi %feed link=@ %items ~]
    =/  link  (slaw %t link.pole)
    ?~  link  [~ ~]
    :^  ~  ~  %sindi-items
    !>  ^-  (list item:ui)
    %+  first-page  now.bowl
    ~(tap in (~(gut by feeds) u.link ~))
    ::
    ::  one feed's later pages, for the ui's "load more"
    ::  .^(json %gx /=sindi=/sindi/feed/~~https~3a.~2f.~2f.example~.com/items/50/50/json)
      [%x %sindi %feed link=@ %items offset=@ count=@ ~]
    =/  link  (slaw %t link.pole)
    ?~  link  [~ ~]
    :^  ~  ~  %sindi-items
    !>  ^-  (list item:ui)
    %+  scag  (slav %ud count.pole)
    %+  slag  (slav %ud offset.pole)
    %-  sort-items
    %+  filter-items  now.bowl
    ~(tap in (~(gut by feeds) u.link ~))
    ::
    ::  .^(json %gx /=sindi=/sindi/urls/json)
    ::  .^((list link:ui:sindi) %gx /=sindi=/sindi/urls/noun)
      [%x %sindi %urls ~]
    ``feed-urls+!>(~(tap in ~(key by feeds)))
    ::
    ::  .^(mime %gx /=sindi=/sindi/icon/mime)
      [%x %sindi %icon ~]
    ``[%mime !>((icon-mime bowl (icon-name now.bowl)))]
    ::
    ::  .^(mime %gx /=sindi=/sindi/icon/3/mime)
    ::  every step is in eyre's cache, so over http this is a fallback
      [%x %sindi %icon step=@ ~]
    =/  step  (slaw %ud step.pole)
    ?~  step  [~ ~]
    ?:  (gte u.step (lent icon-names))  [~ ~]
    ``[%mime !>((icon-mime bowl (snag u.step icon-names)))]
    ==
::
++  on-agent
  |=  [=(pole knot) =sign:agent:gall]
  ^-  (quip card _this)
  ?+    pole  (on-agent:def pole sign)
      [%update %feeds ~]
    ?+    -.sign  (on-agent:def pole sign)
        %fact
      ?+    p.cage.sign  (on-agent:def pole sign)
          %rss-sub-update
        =/  upd  !<(rss-sub-update:rs:rss-sub q.cage.sign)
        ?-    -.upd
            %feed-added
          :_  this
          :~  :*  %pass   /update/feed/(scot %t link.upd)
                  %agent  [our.bowl q.byk.bowl]
                  %watch  /rss-sub/feed/(scot %t link.upd)
          ==  ==
        ::
            %feed-deleted
          ::  drop the per-feed watch, else a later re-add of the
          ::  same url sends a duplicate %watch and never gets acked
          =/  =wire  /update/feed/(scot %t link.upd)
          =/  leave=(list card)
            ?.  (~(has by wex.bowl) [wire our.bowl q.byk.bowl])
              ~
            [%pass wire %agent [our.bowl q.byk.bowl] %leave ~]~
          =/  updated-feeds  (~(del by feeds) link.upd)
          :_  this(feeds updated-feeds)
          ;:  weld
            leave
            :_  ~
            :*  %pass  /eyre/cache
                %arvo  %e
                %set-response  (feed-items-url link.upd)
                ~
            ==
            (cache-recent-items now.bowl updated-feeds)
            ^-  (list card)
            :~  :*  %give  %fact  ~[/x/sindi/urls]
                    feed-urls+!>(~(tap in ~(key by updated-feeds)))
                ==
            ==
          ==
        ==
      ==
    ==
  ::
      [%update %feed link=@ta ~]
    ?+    -.sign  (on-agent:def pole sign)
        %watch-ack
      :_  %=  this
            feeds  (~(put by feeds) [(slav %t link.pole) *(set item:ui)])
          ==
      :~  :*  %give  %fact  ~[/x/sindi/urls]
              :-  %feed-urls
              !>(:-((slav %t link.pole) ~(tap in ~(key by feeds))))
      ==  ==
    ::
        %fact
      ?+    p.cage.sign  (on-agent:def pole sign)
          %rss-item
        =/  src=link:ui   (slav %t link.pole)
        =/  =item:rss:ra  !<(item:rss:ra q.cage.sign)
        =/  existing-items=(unit (set item:ui))
          (~(get by feeds) src)
        =/  incoming-items=(list item:ui)
          %:  feed-items-to-ui
              src
              now.bowl
              :-  %&
              (~(put in *(set item:rss:ra)) item)
          ==
        =/  updated-items=(set item:ui)
          %+  merge-items
            (fall existing-items *(set item:ui))
          incoming-items
        ::
        :_  this(feeds (~(put by feeds) src updated-items))
        (cache-feeds now.bowl (my [src updated-items]~))
      ::
          %atom-entry
        =/  src=link:ui     (slav %t link.pole)
        =/  =entry:atom:ra  !<(entry:atom:ra q.cage.sign)
        =/  existing-items=(unit (set item:ui))
          (~(get by feeds) src)
        =/  incoming-items=(list item:ui)
          %:  feed-items-to-ui
              src
              now.bowl
              :-  %|
              (~(put in *(set entry:atom:ra)) entry)
          ==
        =/  updated-items=(set item:ui)
          %+  merge-items
            (fall existing-items *(set item:ui))
          incoming-items
        ::
        :_  this(feeds (~(put by feeds) src updated-items))
        (cache-feeds now.bowl (my [src updated-items]~))
      ==
    ==
  ==
++  on-arvo
  |=  [=(pole knot) =sign-arvo]
  ^-  (quip card _this)
  ?+  pole
    (on-arvo:def pole sign-arvo)
  ::
      [%sindi %kickoff ~]
    ?>  ?=([%behn %wake *] sign-arvo)
    :_  this
    :~  :*  %pass  /sindi/rss-refresh
            %arvo  %b
            %wait  (next-rss-refresh now.bowl)
        ==
        :*  %pass  /sindi/ui-refresh
            %arvo  %b
            %wait  (add ~m15 now.bowl)
        ==
    ==
  ::
      [%sindi %rss-refresh ~]
    ?>  ?=([%behn %wake *] sign-arvo)
    :_  this
    :~  :*  %pass   ~
            %agent  [our.bowl q.byk.bowl]
            %poke   %rss-sub
            !>([%refresh-now ~])
        ==
        :*  %pass  /sindi/rss-refresh
            %arvo  %b
            %wait  (next-rss-refresh now.bowl)
        ==
    ==
  ::
      [%sindi %ui-refresh ~]
    ?>  ?=([%behn %wake *] sign-arvo)
    :_  this
    ;:  weld
      (cache-recent-items now.bowl feeds)
      (cache-feeds now.bowl feeds)
      ^-  (list card)
      :~  :*  %pass  /sindi/ui-refresh
              %arvo  %b
              %wait  (add ~m15 (m15-floor (add ~m1 now.bowl)))
          ==
          ::  tells the ui the quarter hour turned; it picks the icon itself
          :*  %give  %fact  ~[/x/sindi/icon]
              json+!>(`json`(numb:enjs:format (icon-step now.bowl)))
      ==  ==
    ==
  ==
++  on-leave  on-leave:def
++  on-fail   on-fail:def
--
::
|%
::
::  the newest page of items, both as a fact for live subscribers
::  and as an eyre cache entry for the url the ui scries first, so
::  the runtime answers that request without waking this agent
++  cache-recent-items
  |=  [now=@da feeds=(map link:ui (set item:ui))]
  ^-  (list card)
  =/  items=(list item:ui)  (first-page now (list-all-items feeds))
  :~  [%give %fact ~[/x/sindi/items] %sindi-items !>(items)]
      (cache-page items-url items)
  ==
::
::  each feed's first page, cached for the ui's feed view
++  cache-feeds
  |=  [now=@da feeds=(map link:ui (set item:ui))]
  ^-  (list card)
  %+  turn  ~(tap by feeds)
  |=  [src=link:ui src-items=(set item:ui)]
  (cache-page (feed-items-url src) (first-page now ~(tap in src-items)))
::
::  put a page of items in eyre's cache as json at .url
++  cache-page
  |=  [url=@t items=(list item:ui)]
  ^-  card
  :*  %pass  /eyre/cache
      %arvo  %e
      %set-response  url
      :-  ~
      :+  &
        %payload
      :-  [200 ['content-type' 'application/json']~]
      `(as-octs:mimes:html (en:json:html (items-json items)))
  ==
::
++  icon-mime
  |=  [=bowl:gall name=@ta]
  ^-  mime
  =/  svg=@t
    .^  @t  %cx
        %+  welp
          /(scot %p our.bowl)/[q.byk.bowl]/(scot %da now.bowl)/web/images
        /[name]/svg
    ==
  [/image/'svg+xml' (as-octs:mimes:html svg)]
::
::  the icons never change, so put every step's icon in eyre's
::  cache once at init and let the runtime serve them from then on
++  cache-icons
  |=  =bowl:gall
  ^-  (list card)
  %+  turn  (gulf 0 (dec (lent icon-names)))
  |=  step=@ud
  ^-  card
  :*  %pass  /eyre/cache
      %arvo  %e
      %set-response  (icon-url step)
      :-  ~
      :+  &
        %payload
      :-  [200 ['content-type' 'image/svg+xml']~]
      `q:(icon-mime bowl (snag step icon-names))
  ==
--
