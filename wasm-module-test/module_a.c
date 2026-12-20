typedef unsigned int uint32_t;

volatile uint32_t a_counter = 100;

uint32_t a_add(uint32_t value)
{
    a_counter += value;
    return a_counter;
}

uint32_t a_get_counter(void)
{
    return a_counter;
}
