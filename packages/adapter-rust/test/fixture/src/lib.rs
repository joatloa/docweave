//! Crate docs, see [`Point`] and [the shape](time::Shape).
pub mod time {
    /// A shape.
    pub trait Shape: Send { /// Out.
      type Output; const N: usize; fn area(&self, x: &mut Vec<u8>) -> Option<Self::Output>; fn twice(&self) -> f64 { 1.0 } }
}
mod hidden { pub struct Inner<T: Clone = u8>(pub T, u8); impl<T: Clone> Inner<T> { /// New.
  pub fn new(t: T) -> Self where T: Send { Inner(t, 0) } fn private(&self) {} } }
pub use hidden::Inner; pub use std::collections::HashMap; pub use time::Shape as Form;
#[derive(Clone, Debug)] pub struct Point<'a> { /// X.
 pub x: &'a str, y: i32 }
#[deprecated(note = "use Point")] pub enum E { A, B(i32), C { v: u8 } }
impl<'a> time::Shape for Point<'a> { type Output = u8; const N: usize = 1; fn area(&self, _: &mut Vec<u8>) -> Option<u8> { None } }
pub async unsafe fn go<F>(f: F) -> impl Iterator<Item = u8> + 'static where F: for<'b> Fn(&'b str) -> u8 { std::iter::empty() }
pub const MAX: usize = 1 << 4; pub static S: &str = "a"; pub type Alias<T> = Result<T, Box<dyn std::error::Error + Send>>;
/// Mac.
#[macro_export] macro_rules! mac { ($a:expr) => { $a } }
#[doc(hidden)] pub fn secret() {}
#[cfg(feature = "extra")] pub fn extra() {}
