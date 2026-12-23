//! Questions with memory (item 822): a question that returns is asked in the text written for
//! the answer it was last given, and in its first text when it was never answered that way.
use strata_sim::dilemmas::dilemmas;

#[test]
fn a_returning_question_is_asked_in_the_words_written_for_its_last_answer() {
    let mut with = 0;
    for d in dilemmas() {
        assert_eq!(d.text_after(None), d.text, "{}: a question never answered is asked in its first words", d.id);
        let mut seen = vec![];
        for (k, t) in &d.again {
            assert!(*k < d.options.len(), "{}: again {} names no answer", d.id, k);
            assert!(!seen.contains(k), "{}: two again texts for answer {}", d.id, k);
            seen.push(*k);
            assert!(t != &d.text && t.len() > 40 && t.contains("{region}"), "{}: again {} says nothing new", d.id, k);
            assert_eq!(d.text_after(Some(*k)), t);
        }
        for k in 0..d.options.len() {
            if !seen.contains(&k) {
                assert_eq!(d.text_after(Some(k)), d.text);
            }
        }
        with += !d.again.is_empty() as u32;
    }
    assert!(with >= 14, "only {with} questions have an again form");
}
