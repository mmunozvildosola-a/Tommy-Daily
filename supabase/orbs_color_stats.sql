-- Widen the existing optional detail constraint, retaining all previous rules.
-- Daily Orbs stores four counts in orange, green, blue, purple order.
alter table public.results
  drop constraint round_scores_check,
  add constraint round_scores_check check (
    round_scores is null or (
      array_ndims(round_scores)=1 and array_lower(round_scores,1)=1 and array_position(round_scores,null) is null
      and 0<=all(round_scores)
      and (
        (game='orbs' and cardinality(round_scores)=4 and 3>=all(round_scores)
          and score=round_scores[1]+round_scores[2]+round_scores[3]+round_scores[4])
        or
        (game in ('maptap','magnitudle') and cardinality(round_scores)=5 and 100>=all(round_scores)
          and score=case when game='maptap' then round_scores[1]+round_scores[2]+2*round_scores[3]+3*round_scores[4]+3*round_scores[5]
            else round_scores[1]+round_scores[2]+round_scores[3]+round_scores[4]+round_scores[5] end)
      )
    )
  );
